#!/usr/bin/env node
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { copyFile, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const APK_BUDGET_BYTES = 100_000_000; // Keep every Release asset safely below GitHub's 2 GiB limit.

async function sha256File(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

function formatBytes(bytes) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
}

async function prepare(inputPath, outputDirectory) {
  const input = resolve(inputPath);
  const output = resolve(outputDirectory);
  const inputInfo = await stat(input);
  if (!inputInfo.isFile() || inputInfo.size <= 0) {
    throw new Error(`APK is missing or empty: ${input}`);
  }

  if (inputInfo.size > APK_BUDGET_BYTES) {\n    throw new Error(\n      'APK exceeds the 100 MB release budget: ' + formatBytes(inputInfo.size) + ' (' + inputInfo.size + ' bytes).'\n    );\n  }\n\n  // Start with a clean output folder so a smaller rebuild cannot publish stale split parts.
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });

  const outputFiles = [];
  if (inputInfo.size <= APK_BUDGET_BYTES) {
    const apkName = "ClutchCraft-XR.apk";
    const target = resolve(output, apkName);
    await copyFile(input, target);
    outputFiles.push(target);
  } else {
    let offset = 0;
    let index = 0;
    while (offset < inputInfo.size) {
      const end = Math.min(inputInfo.size - 1, offset + APK_BUDGET_BYTES - 1);
      const partName = `ClutchCraft-XR.apk.part-${String(index).padStart(3, "0")}`;
      const target = resolve(output, partName);
      await pipeline(
        createReadStream(input, { start: offset, end }),
        createWriteStream(target, { flags: "wx" })
      );
      outputFiles.push(target);
      offset = end + 1;
      index += 1;
    }
  }

  const checksums = [];
  for (const file of outputFiles) {
    checksums.push(`${await sha256File(file)}  ${basename(file)}`);
  }
  await writeFile(resolve(output, "SHA256SUMS.txt"), `${checksums.join("\n")}\n`, "utf8");

  const fullHash = await sha256File(input);
  await writeFile(
    resolve(output, "APK-SHA256.txt"),
    `${fullHash}  ClutchCraft-XR.apk (reassembled APK)\nOriginal size: ${inputInfo.size} bytes (${formatBytes(inputInfo.size)})\n`,
    "utf8"
  );

  const parts = outputFiles.map(file => basename(file));
  const instructions = parts.length === 1 && parts[0] === "ClutchCraft-XR.apk"
    ? "This release contains the complete APK as ClutchCraft-XR.apk. Install it directly after verifying SHA256SUMS.txt.\n"
    : [
        "This APK is split into numbered parts because the complete file exceeds GitHub's per-release-asset size limit.",
        "Download every .part-XXX file into the same folder, plus the checksum files.",
        "Verify the downloaded parts with: sha256sum -c SHA256SUMS.txt",
        "",
        "Reassemble with Node.js 22 or newer:",
        `node scripts/package-apk-release.mjs join ClutchCraft-XR.apk ${parts.join(" ")}`,
        "",
        "Then verify the complete APK against APK-SHA256.txt before installing.",
        "The join command writes the reconstructed APK to ClutchCraft-XR.apk.",
        ""
      ].join("\n");
  await writeFile(resolve(output, "REASSEMBLE.txt"), instructions, "utf8");

  const rows = outputFiles.map(async file => {
    const info = await stat(file);
    return `| ${basename(file)} | ${formatBytes(info.size)} |`;
  });
  const tableRows = await Promise.all(rows);
  const report = [
    "## Android APK packaging",
    "",
    `- Complete APK: **${formatBytes(inputInfo.size)}** (${inputInfo.size} bytes)`,
    `- Packaging mode: **${parts.length === 1 ? "single APK" : `split into ${parts.length} parts`}**`,
    "- APK size budget: **100 MB (decimal)** — PASS",
    `- SHA-256: \`${fullHash}\``,
    "",
    "| Release file | Size |",
    "| --- | ---: |",
    ...tableRows,
    "| SHA256SUMS.txt | generated |",
    "| APK-SHA256.txt | generated |",
    "| REASSEMBLE.txt | generated |",
    ""
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFile } = await import("node:fs/promises");
    await appendFile(process.env.GITHUB_STEP_SUMMARY, report, "utf8");
  }
  console.log(report);
}

async function join(outputPath, partPaths) {
  if (partPaths.length === 0) throw new Error("Provide at least one .part file to reassemble.");
  const output = resolve(outputPath);
  const inputs = partPaths.map(path => resolve(path));
  if (inputs.includes(output)) throw new Error("The output APK cannot overwrite one of its input parts.");

  await mkdir(dirname(output), { recursive: true });
  async function* source() {
    for (const input of inputs) {
      const info = await stat(input);
      if (!info.isFile() || info.size <= 0) throw new Error(`Missing or empty APK part: ${input}`);
      yield* createReadStream(input);
    }
  }
  await pipeline(Readable.from(source()), createWriteStream(output));
  const outputInfo = await stat(output);
  console.log(`Reassembled ${output} (${formatBytes(outputInfo.size)}).`);
  console.log(`SHA-256: ${await sha256File(output)}`);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === "prepare" && args.length === 2) {
    await prepare(args[0], args[1]);
    return;
  }
  if (command === "join" && args.length >= 2) {
    await join(args[0], args.slice(1));
    return;
  }
  console.error(
    "Usage:\n" +
    "  node scripts/package-apk-release.mjs prepare <input.apk> <output-directory>\n" +
    "  node scripts/package-apk-release.mjs join <output.apk> <part-1> [part-2 ...]"
  );
  process.exitCode = 2;
}

main().catch(error => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
