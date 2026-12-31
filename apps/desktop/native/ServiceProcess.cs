using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using System.Threading;

namespace TableMax.Desktop
{
    internal sealed class ServiceStopResult
    {
        public string Status { get; }
        public int? ExitCode { get; }
        public bool Confirmed => Status == "drained" && ExitCode == 0;
        public ServiceStopResult(string status, int? exitCode) { Status = status; ExitCode = exitCode; }
    }
    internal sealed class ServiceProcess : IDisposable
    {
        private IntPtr job;
        private Process process;
        private StreamWriter input;
        private StreamReader output, error;
        private readonly Action<string> diagnostics;
        private readonly TaskCompletionSource<Dictionary<string, object>> ready = new TaskCompletionSource<Dictionary<string, object>>();
        private readonly TaskCompletionSource<bool> dataReady = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        public Task DataReady => dataReady.Task;
        private readonly TaskCompletionSource<int> exited = new TaskCompletionSource<int>();
        private volatile bool stopping;
        private readonly object stopLock = new object();
        private Task<ServiceStopResult> stopTask;
        private Task stdoutPump = Task.CompletedTask;
        private string stoppedStatus;
        private bool responseFailed;
        private long migrationProgressTicks;
        private int exitReported;
        private int unexpectedReported;
        private void ReportUnexpected(int code)
        {
            if (!stopping && Interlocked.Exchange(ref unexpectedReported, 1) == 0) UnexpectedExit?.Invoke(code);
        }
        private int requestSequence;
        private readonly Dictionary<int, TaskCompletionSource<Dictionary<string, object>>> requests = new Dictionary<int, TaskCompletionSource<Dictionary<string, object>>>();
        public string CurrentMappingSha256 { get; private set; }
        public event Action<int> UnexpectedExit;
        public int Id => process?.Id ?? 0;
        public bool HasExited => exited.Task.IsCompleted || (process != null && process.HasExited);
        public ServiceProcess(Action<string> diagnostics) { this.diagnostics = diagnostics; }
        public async Task<Dictionary<string, object>> Start(string directory, object configuration, bool reportDataReady = false)
        {
            lock (stopLock) if (stopping || process != null) throw new InvalidOperationException("Local service cannot start after shutdown or start twice.");
            var executable = Path.Combine(directory, "node.exe");
            var service = Path.Combine(directory, "server.cjs");
            if (!File.Exists(executable) || !File.Exists(service)) throw new FileNotFoundException("便携包缺少本地服务文件，请重新解压完整程序包。");
            lock (stopLock)
            {
                if (stopping || process != null) throw new InvalidOperationException("Local service cannot start after shutdown or start twice.");
                job = NativeMethods.CreateKillJob();
                try { process = NativeMethods.StartInJob(job, executable, "\"" + service + "\" --desktop-pipe" + (reportDataReady ? " --desktop-data-ready" : ""), directory, out input, out output, out error); }
                catch { CloseJob(); throw; }
            }
            process.Exited += (_, __) =>
            {
                if (System.Threading.Interlocked.Exchange(ref exitReported, 1) != 0) return;
                var code = process.ExitCode;
                exited.TrySetResult(code);
                ReportUnexpected(code);
            };
            process.EnableRaisingEvents = true;
            stdoutPump = Task.Run(async () =>
            {
                try
                {
                    string line;
                    while ((line = await output.ReadLineAsync()) != null)
                    {
                        if (line.Length > 1048576) throw new IOException("Invalid service startup response.");
                        if (stoppedStatus != null) throw new IOException("Unexpected service response after shutdown.");
                        var message = Json.Decode(line);
                        if (Json.String(message, "type") == "ready")
                        {
                            if (ready.Task.IsCompleted) throw new IOException("Duplicate service readiness.");
                            if (reportDataReady && !dataReady.Task.IsCompleted) throw new IOException("Missing data validation acknowledgement.");
                            if (!(Json.Value(message, "port") is int port) || port < 1 || port > 65535 || string.IsNullOrEmpty(Json.String(message, "hostToken")) || !(Json.Value(message, "health") is Dictionary<string, object>))
                                throw new IOException("Invalid service ready response.");
                            var installation = Json.Value(message, "installation") as Dictionary<string, object>;
                            CurrentMappingSha256 = installation == null ? null : Json.String(installation, "currentMappingSha256");
                            ready.TrySetResult(message);
                        }
                        else if (Json.String(message, "type") == "data-ready")
                        {
                            if (!reportDataReady || message.Count != 1 || ready.Task.IsCompleted || !dataReady.TrySetResult(true))
                                throw new IOException("Unexpected data validation acknowledgement.");
                        }
                        else if (Json.String(message, "type") == "startup-progress")
                        {
                            if (ready.Task.IsCompleted || message.Count != 2 || Json.String(message, "stage") != "data-validation")
                                throw new IOException("Invalid service startup progress.");
                            System.Threading.Interlocked.Exchange(ref migrationProgressTicks, Stopwatch.GetTimestamp());
                            diagnostics("正在核验存档来源与数据完整性，请等待完成。");
                        }
                        else if (Json.String(message, "type") == "error")
                        {
                            if (ready.Task.IsCompleted) throw new IOException("Unexpected service error after readiness.");
                            responseFailed = true;
                            var reason = Json.String(message, "message", "Local service startup failed.");
                            var compatibility = new TableMax.Installation.CompatibilityException(reason);
                            ready.TrySetException(compatibility.CanStartIndependent || reason == "data-directory-in-use" || reason == "data-payload-invalid" ? compatibility : new IOException(reason + " " + Json.String(message, "code", "")));
                        }
                        else if (Json.String(message, "type") == "stopped")
                        {
                            var status = Json.String(message, "status");
                            if (!stopping || message.Count != 2 || stoppedStatus != null || (status != "drained" && status != "save-failed"))
                                throw new IOException("Invalid service stop confirmation.");
                            stoppedStatus = status;
                        }
                        else if (Json.String(message, "type") == "inspection" || Json.String(message, "type") == "update-prepared")
                        {
                            if (!(Json.Value(message, "id") is int id)) throw new IOException("Invalid installation response.");
                            TaskCompletionSource<Dictionary<string, object>> request;
                            lock (requests) { if (!requests.TryGetValue(id, out request)) throw new IOException("Unknown installation response."); requests.Remove(id); }
                            request.TrySetResult(message);
                        }
                        else throw new IOException("Unexpected service response.");
                    }
                    // The process can exit before its already-written error
                    // line has been read. Drain stdout first so EADDRINUSE and
                    // damaged-save diagnostics win over a generic exit error.
                    ready.TrySetException(new IOException("Local service exited before reporting readiness."));
                }
                catch (Exception cause)
                {
                    responseFailed = true;
                    if (!ready.TrySetException(cause) && ready.Task.Status == TaskStatus.RanToCompletion) ReportUnexpected(1);
                }
                finally { lock (requests) { foreach (var request in requests.Values) request.TrySetException(new IOException("Service installation channel closed.")); requests.Clear(); } }
            });
            _ = Task.Run(async () =>
            {
                try { string line; while ((line = await error.ReadLineAsync()) != null) diagnostics(line); }
                catch (ObjectDisposedException) { }
                catch (IOException) { }
            });
            input.WriteLine(Json.Encode(new { type = "start", config = configuration }));
            var waiting = Stopwatch.StartNew();
            while (!ready.Task.IsCompleted)
            {
                await Task.WhenAny(ready.Task, Task.Delay(250));
                if (ready.Task.IsCompleted) break;
                var progress = System.Threading.Interlocked.Read(ref migrationProgressTicks);
                if (progress == 0 && waiting.Elapsed.TotalSeconds >= 20)
                    throw new TimeoutException("Local service startup timed out.");
                if (progress != 0 && ((Stopwatch.GetTimestamp() - progress) / (double)Stopwatch.Frequency >= 120 || waiting.Elapsed.TotalMinutes >= 30))
                    throw new TimeoutException("Save validation startup timed out.");
            }
            return await ready.Task;
        }
        public Task<ServiceStopResult> Stop()
        {
            lock (stopLock) return stopTask ?? (stopTask = StopCore());
        }
        public async Task<Dictionary<string, object>> InstallationRequest(bool prepare)
        {
            if (stopping || process == null || HasExited) throw new IOException("本地服务已停止。");
            var id = Interlocked.Increment(ref requestSequence);
            var completion = new TaskCompletionSource<Dictionary<string, object>>(TaskCreationOptions.RunContinuationsAsynchronously);
            lock (requests) requests.Add(id, completion);
            try
            {
                lock (stopLock) { if (stopping) throw new IOException("本地服务正在停止。"); input.WriteLine(Json.Encode(new { type = prepare ? "prepare-update" : "inspect", id })); }
                if (await Task.WhenAny(completion.Task, Task.Delay(5000)) != completion.Task) throw new TimeoutException("更新保存检查超时。");
                var response = await completion.Task;
                if (Json.String(response, "type") != (prepare ? "update-prepared" : "inspection") || Json.String(response, "currentMappingSha256") != CurrentMappingSha256) throw new IOException("更新保存检查身份不匹配。");
                return response;
            }
            finally { lock (requests) requests.Remove(id); }
        }
        private async Task<ServiceStopResult> StopCore()
        {
            stopping = true;
            if (process == null) return new ServiceStopResult("not-started", null);
            try { input?.WriteLine(Json.Encode(new { type = "stop" })); input?.Close(); }
            catch (IOException) { }
            catch (ObjectDisposedException) { }
            // A zero process exit is insufficient: drain the private stdout pump
            // so a confirmation written immediately before exit is not lost.
            var complete = Task.WhenAll(exited.Task, stdoutPump);
            if (await Task.WhenAny(complete, Task.Delay(5000)) != complete)
            {
                // Closing the job stops the service and every remaining descendant.
                CloseJob();
                await Task.WhenAny(exited.Task, Task.Delay(1000));
                return new ServiceStopResult("forced", exited.Task.IsCompleted ? (int?)await exited.Task : null);
            }
            await complete;
            var code = await exited.Task;
            return new ServiceStopResult(!responseFailed && stoppedStatus == "drained" && code == 0 ? "drained"
                : !responseFailed && stoppedStatus == "save-failed" ? "save-failed" : "failed", code);
        }
        private void CloseJob() { if (job != IntPtr.Zero) { NativeMethods.CloseHandle(job); job = IntPtr.Zero; } }
        public void Dispose()
        {
            CloseJob();
            input?.Dispose(); output?.Dispose(); error?.Dispose(); process?.Dispose();
        }
    }
}
