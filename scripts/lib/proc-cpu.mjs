import fs from 'node:fs';
// CPU time (user+system, ms) of a process and all its descendants, from /proc.
function descendants(pid) {
  const out = [pid];
  const kids = new Map();
  for (const p of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try {
      const s = fs.readFileSync('/proc/' + p + '/stat', 'utf8');
      const ppid = Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[1]);
      if (!kids.has(ppid)) kids.set(ppid, []);
      kids.get(ppid).push(Number(p));
    } catch {}
  }
  const stack = [pid];
  while (stack.length) {
    const c = stack.pop();
    for (const k of kids.get(c) || []) { out.push(k); stack.push(k); }
  }
  return out;
}
export function cpuMs(pid) {
  let t = 0;
  for (const p of descendants(pid)) {
    try {
      const s = fs.readFileSync('/proc/' + p + '/stat', 'utf8');
      const f = s.slice(s.lastIndexOf(')') + 2).split(' ');
      t += Number(f[11]) + Number(f[12]);
    } catch {}
  }
  return t * 10; // USER_HZ = 100
}

// The Chromium main process is the one whose command line has our --user-data-dir and no --type=.
export function findBrowserPid(profileDir) {
  for (const p of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try {
      const cmd = fs.readFileSync('/proc/' + p + '/cmdline', 'utf8');
      if (cmd.includes('--user-data-dir=' + profileDir) && !cmd.includes('--type=')) return Number(p);
    } catch {}
  }
  throw new Error('browser pid not found for ' + profileDir);
}
