'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');

const {
    createWorkloadPlan
} = require('../lib/seeded-workload');

const {
    executeWorkload
} = require('../lib/workload-executor');

const {
    createGatewayClient
} = require('../lib/gateway-client');

const { values } = parseArgs({
    options: {
        seed: {
            type: 'string',
            default: '42'
        },
        rps: {
            type: 'string',
            default: '2'
        },
        duration: {
            type: 'string',
            default: '60'
        },
        concurrency: {
            type: 'string',
            default: '8'
        },
        'request-timeout': {
            type: 'string',
            default: '10000'
        },
        gateway: {
            type: 'string',
            default: 'http://127.0.0.1:3000'
        },
        'confirm-inventory': {
            type: 'boolean',
            default: false
        },
        'dry-run': {
            type: 'boolean',
            default: false
        }
    }
});

function writeJson(filename, data) {
    fs.writeFileSync(
        filename,
        JSON.stringify(data, null, 2) + '\n'
    );
}

function appendJsonLine(filename, data) {
    fs.appendFileSync(
        filename,
        JSON.stringify(data) + '\n'
    );
}

function calculateLatency(results) {
    const latencies = results
        .filter(result =>
            result.outcome === 'response' &&
            Number.isFinite(result.latencyMs)
        )
        .map(result => result.latencyMs)
        .sort((a, b) => a - b);

    if (latencies.length === 0) {
        return {
            count: 0,
            meanMs: null,
            p50Ms: null,
            p95Ms: null,
            p99Ms: null
        };
    }

    function percentile(p) {
        const index = Math.min(
            latencies.length - 1,
            Math.ceil(
                latencies.length * p
            ) - 1
        );

        return latencies[index];
    }

    return {
        count: latencies.length,

        meanMs:
            latencies.reduce(
                (sum, value) => sum + value,
                0
            ) / latencies.length,

        p50Ms: percentile(0.50),
        p95Ms: percentile(0.95),
        p99Ms: percentile(0.99)
    };
}

async function main() {
    const plan = createWorkloadPlan({
        seed: Number(values.seed),
        rps: Number(values.rps),
        durationSeconds: Number(values.duration)
    });

    console.log('\n--- Workload plan ---');

    console.log(JSON.stringify({
        seed: plan.seed,
        rps: plan.rps,
        durationSeconds: plan.durationSeconds,
        totalRequests: plan.totalRequests,
        operationCounts: plan.operationCounts,
        inventoryDemand: plan.inventoryDemand,
        planHash: plan.planHash
    }, null, 2));

    if (values['dry-run']) {
        console.log(
            '\nDry run complete. No HTTP requests sent.'
        );

        return;
    }

    if (!values['confirm-inventory']) {
        throw new Error(
            'Confirm sufficient test inventory using ' +
            '--confirm-inventory before executing'
        );
    }

    const client = createGatewayClient({
        gateway: values.gateway
    });

    const experimentId = randomUUID();

    const outputDirectory = path.join(
        __dirname,
        '..',
        'results',
        experimentId
    );

    fs.mkdirSync(outputDirectory, {
        recursive: true
    });

    const files = {
        metadata: path.join(
            outputDirectory,
            'metadata.json'
        ),

        plan: path.join(
            outputDirectory,
            'workload-plan.json'
        ),

        requests: path.join(
            outputDirectory,
            'requests.jsonl'
        ),

        summary: path.join(
            outputDirectory,
            'summary.json'
        )
    };

    const controller = new AbortController();

    const cancel = () => {
        console.log('\nCancellation requested.');

        controller.abort();
    };

    process.once('SIGINT', cancel);
    process.once('SIGTERM', cancel);

    const metadata = {
        experimentId,
        experimentType: 'seeded_gateway_workload',
        createdAt: new Date().toISOString(),
        gateway: client.baseUrl,
        seed: plan.seed,
        planHash: plan.planHash,
        workloadVersion: plan.version,
        maxConcurrency: Number(values.concurrency),
        requestTimeoutMs:
            Number(values['request-timeout']),
        inventoryConfirmed: true,
        nodeVersion: process.version
    };

    try {
        writeJson(files.metadata, metadata);
        writeJson(files.plan, plan);

        fs.writeFileSync(files.requests, '');

        await client.login({
            username:
                process.env.WORKLOAD_USERNAME ||
                'alice',

            password:
                process.env.WORKLOAD_PASSWORD ||
                'alice-pass',

            signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(5000)
            ])
        });

        console.log('\nGateway authentication successful.');

        console.log(
            `Experiment ID: ${experimentId}`
        );

        console.log(
            `Executing ${plan.totalRequests} planned requests...`
        );

        let recorded = 0;

        const execution = await executeWorkload({
            plan,

            executeRequest:
                client.executeRequest,

            maxConcurrency:
                Number(values.concurrency),

            requestTimeoutMs:
                Number(values['request-timeout']),

            signal: controller.signal,

            onResult: result => {
                appendJsonLine(
                    files.requests,
                    {
                        experimentId,
                        recordedAt:
                            new Date().toISOString(),
                        ...result
                    }
                );

                recorded++;

                if (
                    recorded % 25 === 0 ||
                    recorded === plan.totalRequests
                ) {
                    console.log(
                        `Recorded ${recorded}/` +
                        `${plan.totalRequests}`
                    );
                }
            }
        });

        const {
            results,
            ...executionSummary
        } = execution;

        const operationOutcomes = {};

        for (const result of results) {
            const operation = result.operation;

            operationOutcomes[operation] ??= {};

            const key =
                result.outcome === 'response'
                    ? String(result.statusCode)
                    : result.outcome;

            operationOutcomes[operation][key] =
                (
                    operationOutcomes[operation][key]
                    ?? 0
                ) + 1;
        }

        const summary = {
            experimentId,

            completed:
                !execution.interrupted &&
                execution.recordedRequests ===
                plan.totalRequests,

            ...executionSummary,

            operationOutcomes,

            responseLatency:
                calculateLatency(results),

            evidenceDirectory: outputDirectory
        };

        writeJson(files.summary, summary);

        console.log('\n--- Experiment summary ---');

        console.log(
            JSON.stringify(summary, null, 2)
        );

        if (!summary.completed) {
            process.exitCode = 1;
        }

    } catch (error) {
        writeJson(files.summary, {
            experimentId,
            completed: false,
            failedAt: new Date().toISOString(),
            error: String(error.message)
        });

        throw error;

    } finally {
        process.removeListener('SIGINT', cancel);
        process.removeListener('SIGTERM', cancel);
    }
}

main().catch(error => {
    console.error('Workload failed:', error.message);

    if (error.cause) {
        console.error('Underlying cause:', error.cause);
    }

    process.exitCode = 1;
});