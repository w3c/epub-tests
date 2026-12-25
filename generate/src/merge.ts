import type { Raw_ImplementationReport } from './lib/types.ts';
import { Command }                       from 'commander';


function main() {
    const program = new Command();

    // Configure the command-line interface and accept two input files:
    // the newer report and the older report to merge data from.
    program
        .name('merge')
        .description('Merge the old testing results into a new one.')
        .usage('[options] <newFile> <oldFile>')
        .option('-i, --info', 'run the script but dump only the additions')
        .arguments('<newFile> <oldFile>')
        .parse(["", "", ...Deno.args]);

    const options = program.opts();
    const info    = options.info ?? false;

    // Commander may accept missing arguments, so verify both file names explicitly.
    if (program.args.length < 2) {
        console.error("Usage: [-i|--info] <newFile> <oldFile>");
        Deno.exit(1);
    }

    const changed: string[] = [];

    const newFile: string = program.args[0];
    const oldFile: string = program.args[1];

    // Read and parse the reports as implementation report objects.
    const newReport: Raw_ImplementationReport = JSON.parse(Deno.readTextFileSync(newFile)) as Raw_ImplementationReport;
    const oldReport: Raw_ImplementationReport = JSON.parse(Deno.readTextFileSync(oldFile)) as Raw_ImplementationReport;

    // A merge is only possible when both reports contain a tests object.
    if (!newReport.tests || typeof newReport.tests !== "object") {
        console.error("Could not read the new test results");
        Deno.exit(1);
    }

    if (!oldReport.tests || typeof oldReport.tests !== "object") {
        console.error("Could not read the old test results");
        Deno.exit(1);
    }

    // First pass: preserve useful values from the old report for tests that
    // exist in the new report but are marked as "n/a".
    for (const key in newReport.tests) {
        const value = newReport.tests[key];

        if (value === "n/a") {
            // Check whether the old report provides an actual test result.
            if (key in oldReport.tests) {
                const oldValue = oldReport.tests[key];

                if (oldValue !== "n/a") {
                    newReport.tests[key] = oldValue;
                    changed.push(`Took over ${key} with value ${oldValue}`);
                }
            }
        }
    }

    // Second pass: add test entries that are present only in the old report.
    // Ignore "n/a" values so they do not add empty or useless results.
    for (const key in oldReport.tests) {
        if (key in newReport.tests) {
            continue;
        }

        const oldValue = oldReport.tests[key];

        if (oldValue !== "n/a") {
            newReport.tests[key] = oldValue;
            changed.push(`Took over ${key} with value ${oldValue}`);
        }
    }

    // In info mode, report only which values were copied; otherwise, emit
    // the complete merged report as formatted JSON.
    if (info) {
        console.log(changed);
    } else {
        console.log(JSON.stringify(newReport, null, 4));
    }
}

main();
