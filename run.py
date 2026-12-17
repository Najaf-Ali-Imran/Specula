import os
from pathlib import Path
import subprocess
import sys
import time


def get_python(backend_dir):
    win_py = backend_dir / ".venv" / "Scripts" / "python.exe"
    if win_py.exists():
        return win_py
    unix_py = backend_dir / ".venv" / "bin" / "python"
    if unix_py.exists():
        return unix_py
    return Path(sys.executable)


def stop_proc(proc):
    if proc is None or proc.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    else:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


def main():
    root = Path(__file__).resolve().parent
    backend_dir = root / "backend"
    frontend_dir = root / "frontend"

    py_bin = str(get_python(backend_dir))
    npm_bin = "npm.cmd" if os.name == "nt" else "npm"

    backend = None
    frontend = None
    try:
        backend = subprocess.Popen([py_bin, "-m", "uvicorn", "main:app", "--reload"], cwd=backend_dir)
        frontend = subprocess.Popen([npm_bin, "run", "dev"], cwd=frontend_dir)

        print("backend: http://127.0.0.1:8000")
        print("frontend: http://localhost:3000")
        print("press Ctrl+C to stop both")

        while True:
            if backend.poll() is not None or frontend.poll() is not None:
                break
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        stop_proc(backend)
        stop_proc(frontend)
        print("stopped")


if __name__ == "__main__":
    main()
