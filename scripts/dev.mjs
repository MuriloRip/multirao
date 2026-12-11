// Sobe backend (porta 3001) e frontend Vite (porta 5173) juntos, sem
// depender de pacote extra. Ctrl+C encerra os dois.
import { spawn } from "node:child_process";

const jobs = [
  spawn("npm", ["--prefix", "server", "run", "dev"], { stdio: "inherit", shell: true }),
  spawn("npm", ["--prefix", "client", "run", "dev"], { stdio: "inherit", shell: true }),
];

let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const j of jobs) j.kill("SIGINT");
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const j of jobs) {
  j.on("exit", (code) => {
    if (!stopping) {
      console.error(`Um processo de dev saiu (código ${code}); encerrando o outro.`);
      stop();
      process.exit(code ?? 1);
    }
  });
}
