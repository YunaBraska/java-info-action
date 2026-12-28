import {execFileSync, spawnSync} from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

test.each([
    {depth: 0, version: 11},
    {depth: 1, version: 17},
    {depth: -1, version: 21},
])('scans all project folders up to depth $depth', ({depth, version}) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'java-info-'));
    try {
        const workspace = path.join(root, 'workspace');
        for (const [dir, java] of [['', '11'], ['a', '12'], ['a/child', '21'], ['b', '13'], ['c', '17']]) {
            const folder = path.join(workspace, 'sub', dir);
            fs.mkdirSync(folder, {recursive: true});
            fs.writeFileSync(path.join(folder, '.java-version'), java);
        }

        const result = execFileSync(process.execPath, [path.join(__dirname, '../dist/index.js')], {
            cwd: root,
            encoding: 'utf8',
            env: {
                GITHUB_WORKSPACE: workspace,
                'INPUT_WORK-DIR': 'sub',
                'INPUT_DEEP': String(depth),
                'INPUT_JV-FALLBACK': '8'
            }
        });

        expect(result).toContain('"java_version": ' + version);
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});

test('ignores backup files when detecting the project builder', () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'java-backups-'));
    try {
        fs.writeFileSync(path.join(project, 'pom.xml.bak'), '<project/>');
        fs.writeFileSync(path.join(project, 'build.gradle.old'), 'sourceCompatibility = 21');
        const result = execFileSync(process.execPath, [path.join(__dirname, '../dist/index.js')], {
            cwd: project, encoding: 'utf8', env: {GITHUB_WORKSPACE: project}
        });
        expect(result).toContain('"is_maven": false');
        expect(result).toContain('"is_gradle": false');
    } finally {
        fs.rmSync(project, {recursive: true, force: true});
    }
});

test('rejects non-integer scan depths', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'java-depth-'));
    try {
        const result = spawnSync(process.execPath, [path.join(__dirname, '../dist/index.js')], {
            cwd: root, encoding: 'utf8', env: {'INPUT_DEEP': '1.5'}
        });
        expect(result.status).toBe(1);
        expect(result.stdout).toContain('deep must be -1 or a non-negative integer');
    } finally {
        fs.rmSync(root, {recursive: true, force: true});
    }
});
