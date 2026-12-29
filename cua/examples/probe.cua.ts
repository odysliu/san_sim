// Paste into cua_run_code on Windows DSH (cwd = repo root).
// This file is documentation; the cua_run_code runtime supplies the global `cua` and `inspect`.
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const wf = await import(pathToFileURL(path.join(process.cwd(), 'cua/san_sim_cua.mjs')).href);

const run = await wf.createRun({ label: 'probe', purpose: '只读首次探测；不点击' });
try {
  const p = await wf.probeGame(cua, run);
  inspect('capabilities', p.capabilities);
  inspect('windows', p.windows);
  inspect('screenshot meta', p.screenshot, p.uia);
  inspect(p.image); // model reads the picture
  // After viewing the image, fill elements:
  // await wf.recordObservation(run, {page:'entry-unknown', pageLabel:'待命名画面', screenshot:p.screenshot, elements:[]});
  inspect({ runDir: run.dir, runId: run.runId, counts: await wf.runCounts(run) });
} catch (e) {
  inspect('PROBE_FAILED', String(e?.stack ?? e));
}
