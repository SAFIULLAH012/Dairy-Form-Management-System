using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace DairyFarmERP
{
    static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        private const int PORT = 3001;
        private static readonly string HEALTH_URL = "http://127.0.0.1:" + PORT + "/api/health";
        private static readonly string APP_URL = "http://127.0.0.1:" + PORT;

        private static NotifyIcon trayIcon;
        private static Process serverProcess;
        private static string baseDir;

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            baseDir = AppDomain.CurrentDomain.BaseDirectory;

            bool isFirstInstance;
            using (Mutex mutex = new Mutex(true, "Global\\DairyFarmERP_TrayInstanceMutex", out isFirstInstance))
            {
                if (!isFirstInstance)
                {
                    // If the backend server is dead or unresponsive, restart it so the window can open properly
                    if (!CheckServerHealth())
                    {
                        KillOtherLauncherInstances();
                        FreePortIfOccupied(PORT);
                        StartBackendServer();
                    }
                    LaunchAppWindow();
                    return;
                }

                // Automatically ensure custom Desktop shortcut with round farm icon is created
                EnsureDesktopShortcut();

                // 1. Ensure backend server is running
                if (!CheckServerHealth())
                {
                    if (!StartBackendServer())
                    {
                        return; // Startup failed and showed message
                    }
                }

                // 2. Launch Dedicated Desktop Window
                LaunchAppWindow();

                // 3. Setup System Tray Icon for Background Lifecycle Management
                trayIcon = new NotifyIcon();
                trayIcon.Text = "BA Farm - Dairy ERP";
                string iconPath = Path.Combine(baseDir, "ba-farm.ico");
                if (File.Exists(iconPath))
                {
                    try { trayIcon.Icon = new Icon(iconPath); }
                    catch { trayIcon.Icon = SystemIcons.Application; }
                }
                else
                {
                    trayIcon.Icon = SystemIcons.Application;
                }
                trayIcon.Visible = true;

                ContextMenu menu = new ContextMenu();
                menu.MenuItems.Add(new MenuItem("Open BA Farm", (s, e) => LaunchAppWindow()));
                menu.MenuItems.Add(new MenuItem("-"));
                menu.MenuItems.Add(new MenuItem("Exit BA Farm", (s, e) =>
                {
                    ShutdownApp();
                }));

                trayIcon.ContextMenu = menu;
                trayIcon.DoubleClick += (s, e) => LaunchAppWindow();

                Application.ApplicationExit += (s, e) =>
                {
                    ShutdownApp();
                };

                Application.Run();
            }
        }

        private static void KillOtherLauncherInstances()
        {
            try
            {
                int currentId = Process.GetCurrentProcess().Id;
                Process[] procs = Process.GetProcessesByName("DairyFarmERP");
                foreach (Process p in procs)
                {
                    if (p.Id != currentId)
                    {
                        try { p.Kill(); } catch { }
                    }
                }
            }
            catch { }
        }

        private static bool StartBackendServer()
        {
            string nodePath = FindNodeExecutable();
            if (string.IsNullOrEmpty(nodePath))
            {
                DialogResult res = MessageBox.Show(
                    "Node.js runtime was not detected on this computer.\n\n" +
                    "To run BA Farm Management System, you need Node.js:\n" +
                    "1. Install Node.js (LTS version) from https://nodejs.org\n" +
                    "   OR\n" +
                    "2. Place a portable 'node.exe' directly inside this app folder.\n\n" +
                    "Would you like to open https://nodejs.org to download it now?",
                    "BA Farm Management System - Setup Requirement",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Information
                );
                if (res == DialogResult.Yes)
                {
                    try { Process.Start("https://nodejs.org/"); } catch { }
                }
                return false;
            }

            string serverCjs = Path.Combine(baseDir, "server.cjs");
            string serverScript = Path.Combine(baseDir, "node_modules", "tsx", "dist", "cli.mjs");
            string serverTs = Path.Combine(baseDir, "server.ts");

            string launchArgs;
            if (File.Exists(serverCjs))
            {
                launchArgs = "\"" + serverCjs + "\"";
            }
            else if (File.Exists(serverScript) && File.Exists(serverTs))
            {
                launchArgs = "\"" + serverScript + "\" \"" + serverTs + "\"";
            }
            else
            {
                MessageBox.Show(
                    "Application files are missing from:\n" + baseDir,
                    "Dairy Farm ERP - File Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return false;
            }

            ProcessStartInfo psi = new ProcessStartInfo
            {
                FileName = nodePath,
                Arguments = launchArgs,
                WorkingDirectory = baseDir,
                CreateNoWindow = true,
                UseShellExecute = false,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            psi.EnvironmentVariables["PORT"] = PORT.ToString();
            psi.EnvironmentVariables["NODE_ENV"] = "production";
            psi.EnvironmentVariables["NODE_SKIP_PLATFORM_CHECK"] = "1";

            // Free port 3001 if occupied by an unresponsive or orphan process
            FreePortIfOccupied(PORT);

            try
            {
                serverProcess = Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Failed to start backend server:\n" + ex.Message,
                    "Dairy Farm ERP - Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return false;
            }

            // Wait up to 30 seconds for server health
            int attempts = 0;
            while (attempts < 60)
            {
                Thread.Sleep(500);
                if (CheckServerHealth())
                {
                    return true;
                }
                if (serverProcess != null && serverProcess.HasExited)
                {
                    MessageBox.Show(
                        "Backend server exited unexpectedly with code " + serverProcess.ExitCode + ".",
                        "Dairy Farm ERP - Server Error",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return false;
                }
                attempts++;
            }

            MessageBox.Show(
                "Backend server startup timed out. Please check logs.",
                "Dairy Farm ERP - Timeout",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning
            );
            return false;
        }

        private static void LaunchAppWindow()
        {
            try
            {
                // Verify server is alive; if not, spin it up before launching browser
                if (!CheckServerHealth())
                {
                    StartBackendServer();
                }

                string browserPath = FindBrowserExecutable();

                if (!string.IsNullOrEmpty(browserPath))
                {
                    string profileDir = Path.Combine(
                        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        "BA Farm",
                        "browser_profile"
                    );
                    try
                    {
                        if (!Directory.Exists(profileDir)) Directory.CreateDirectory(profileDir);
                    }
                    catch { }

                    // Clean application window: dedicated isolated profile without PWA morphing or collisions
                    ProcessStartInfo psi = new ProcessStartInfo
                    {
                        FileName = browserPath,
                        Arguments = "--app=\"" + APP_URL + "\" --new-window --window-size=1366,850 --user-data-dir=\"" + profileDir + "\" --no-first-run --no-default-browser-check",
                        UseShellExecute = false
                    };
                    Process.Start(psi);
                }
                else
                {
                    Process.Start(new ProcessStartInfo(APP_URL) { UseShellExecute = true });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Could not open application window:\n" + ex.Message,
                    "BA Farm",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static bool CheckServerHealth()
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(HEALTH_URL);
                req.Method = "GET";
                req.Timeout = 1200;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static string FindNodeExecutable()
        {
            // 1. Check portable node runtime inside app directory or runtime/ subfolder
            string localNode = Path.Combine(baseDir, "node.exe");
            if (File.Exists(localNode)) return localNode;

            string runtimeNode = Path.Combine(baseDir, "runtime", "node.exe");
            if (File.Exists(runtimeNode)) return runtimeNode;

            // 2. Standard system locations
            string standardPath = @"C:\Program Files\nodejs\node.exe";
            if (File.Exists(standardPath)) return standardPath;

            string standardPathX86 = @"C:\Program Files (x86)\nodejs\node.exe";
            if (File.Exists(standardPathX86)) return standardPathX86;

            // 3. System PATH directories
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] dirs = pathEnv.Split(';');
            foreach (string dir in dirs)
            {
                string full = Path.Combine(dir.Trim(), "node.exe");
                if (File.Exists(full)) return full;
            }

            return null;
        }

        private static string FindBrowserExecutable()
        {
            // 1. Prefer Google Chrome (instant dedicated app window, no PWA conversion flicker)
            string chrome1 = @"C:\Program Files\Google\Chrome\Application\chrome.exe";
            if (File.Exists(chrome1)) return chrome1;

            string chrome2 = @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe";
            if (File.Exists(chrome2)) return chrome2;

            string localChrome = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                @"Google\Chrome\Application\chrome.exe"
            );
            if (File.Exists(localChrome)) return localChrome;

            // 2. Microsoft Edge as fallback
            string edge1 = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
            if (File.Exists(edge1)) return edge1;

            string edge2 = @"C:\Program Files\Microsoft\Edge\Application\msedge.exe";
            if (File.Exists(edge2)) return edge2;

            string localEdge = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                @"Microsoft\Edge\Application\msedge.exe"
            );
            if (File.Exists(localEdge)) return localEdge;

            return null;
        }

        private static void FreePortIfOccupied(int port)
        {
            try
            {
                Process netstat = new Process
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "cmd.exe",
                        Arguments = "/c netstat -ano | findstr :" + port,
                        UseShellExecute = false,
                        RedirectStandardOutput = true,
                        CreateNoWindow = true
                    }
                };
                netstat.Start();
                string output = netstat.StandardOutput.ReadToEnd();
                netstat.WaitForExit();

                char[] sep = new char[] { '\r', '\n' };
                string[] lines = output.Split(sep, StringSplitOptions.RemoveEmptyEntries);
                foreach (string line in lines)
                {
                    if (line.Contains("LISTENING") || line.Contains("LISTEN"))
                    {
                        string[] parts = line.Trim().Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
                        if (parts.Length > 0)
                        {
                            string pidStr = parts[parts.Length - 1];
                            int pid;
                            if (int.TryParse(pidStr, out pid) && pid > 0)
                            {
                                try
                                {
                                    Process p = Process.GetProcessById(pid);
                                    if (p.ProcessName.ToLower().Contains("node"))
                                    {
                                        KillProcessTree(p);
                                        Thread.Sleep(500);
                                    }
                                }
                                catch { }
                            }
                        }
                    }
                }
            }
            catch { }
        }

        private static void ShutdownApp()
        {
            try
            {
                if (trayIcon != null)
                {
                    trayIcon.Visible = false;
                    trayIcon.Dispose();
                    trayIcon = null;
                }

                if (serverProcess != null && !serverProcess.HasExited)
                {
                    KillProcessTree(serverProcess);
                }
            }
            catch { }
            finally
            {
                Application.Exit();
            }
        }

        private static void EnsureDesktopShortcut()
        {
            try
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
                string shortcutPath = Path.Combine(desktop, "BA Farm.lnk");
                string exePath = Path.Combine(baseDir, "DairyFarmERP.exe");
                string iconPath = Path.Combine(baseDir, "ba-farm.ico");

                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType != null)
                {
                    object shell = Activator.CreateInstance(shellType);
                    object shortcut = shellType.InvokeMember("CreateShortcut", System.Reflection.BindingFlags.InvokeMethod, null, shell, new object[] { shortcutPath });
                    if (shortcut != null)
                    {
                        Type scType = shortcut.GetType();
                        scType.InvokeMember("TargetPath", System.Reflection.BindingFlags.SetProperty, null, shortcut, new object[] { exePath });
                        scType.InvokeMember("WorkingDirectory", System.Reflection.BindingFlags.SetProperty, null, shortcut, new object[] { baseDir });
                        scType.InvokeMember("Description", System.Reflection.BindingFlags.SetProperty, null, shortcut, new object[] { "BA Farm Management System" });
                        if (File.Exists(iconPath))
                        {
                            scType.InvokeMember("IconLocation", System.Reflection.BindingFlags.SetProperty, null, shortcut, new object[] { iconPath + ",0" });
                        }
                        scType.InvokeMember("Save", System.Reflection.BindingFlags.InvokeMethod, null, shortcut, null);
                    }
                }
            }
            catch { }
        }

        private static void KillProcessTree(Process proc)
        {
            if (proc == null) return;
            try
            {
                if (!proc.HasExited)
                {
                    Process killer = Process.Start(new ProcessStartInfo
                    {
                        FileName = "taskkill",
                        Arguments = "/PID " + proc.Id + " /T /F",
                        CreateNoWindow = true,
                        UseShellExecute = false
                    });
                    if (killer != null)
                    {
                        killer.WaitForExit(3000);
                    }
                }
            }
            catch { }
        }
    }
}
