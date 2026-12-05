// Local preview server for the Windows/IIS build (deploy-iis) — no IIS or PHP needed.
// Serves static files, applies the same rules as web.config, and runs tmsg.ashx through the real ASP.NET runtime.
//
// Build + run: tools/local-server/run.cmd   (then open http://localhost:8090/demo/)
// Compiled with the C# 5 compiler that ships with Windows (.NET Framework 4.x).
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web;
using System.Web.Hosting;

public class AspHost : MarshalByRefObject
{
    public override object InitializeLifetimeService() { return null; }

    public object[] Process(string method, string query, byte[] body, string[][] headers, string remote)
    {
        var wr = new Worker("tmsg.ashx", query, method, body, headers, remote);
        HttpRuntime.ProcessRequest(wr);
        wr.Done.WaitOne(60000);
        return new object[] { wr.Status, wr.Headers.ToArray(), wr.Body.ToArray() };
    }
}

public class Worker : SimpleWorkerRequest
{
    readonly string method, remote; readonly byte[] body;
    readonly Dictionary<string, string> h = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    public int Status = 200;
    public List<string[]> Headers = new List<string[]>();
    public MemoryStream Body = new MemoryStream();
    public ManualResetEvent Done = new ManualResetEvent(false);

    public Worker(string page, string query, string method, byte[] body, string[][] headers, string remote) : base(page, query, TextWriter.Null)
    {
        this.method = method; this.body = body; this.remote = remote;
        foreach (var x in headers) h[x[0]] = x[1];
    }
    public override string GetHttpVerbName() { return method; }
    public override string GetRemoteAddress() { return remote; }
    public override byte[] GetPreloadedEntityBody() { return body; }
    public override int GetPreloadedEntityBodyLength() { return body == null ? 0 : body.Length; }
    public override int GetTotalEntityBodyLength() { return body == null ? 0 : body.Length; }
    public override bool IsEntireEntityBodyIsPreloaded() { return true; }
    public override string GetKnownRequestHeader(int index) { string v; return h.TryGetValue(GetKnownRequestHeaderName(index), out v) ? v : null; }
    public override string[][] GetUnknownRequestHeaders() { return h.Where(kv => GetKnownRequestHeaderIndex(kv.Key) < 0).Select(kv => new[] { kv.Key, kv.Value }).ToArray(); }
    public override string GetUnknownRequestHeader(string name) { string v; return h.TryGetValue(name, out v) ? v : null; }
    public override void SendStatus(int statusCode, string statusDescription) { Status = statusCode; }
    public override void SendKnownResponseHeader(int index, string value) { Headers.Add(new[] { GetKnownResponseHeaderName(index), value }); }
    public override void SendUnknownResponseHeader(string name, string value) { Headers.Add(new[] { name, value }); }
    public override void SendResponseFromMemory(byte[] data, int length) { Body.Write(data, 0, length); }
    public override void EndOfRequest() { Done.Set(); }
}

public static class Program
{
    static AspHost asp;
    static string siteDir;
    const string VDir = "/demo";

    static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" },
        { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" }, { ".gif", "image/gif" }, { ".webp", "image/webp" },
        { ".svg", "image/svg+xml" }, { ".ico", "image/x-icon" }, { ".txt", "text/plain; charset=utf-8" }, { ".json", "application/json" },
        { ".woff2", "font/woff2" }, { ".woff", "font/woff" },
    };

    public static void Main(string[] args)
    {
        siteDir = Path.GetFullPath(args[0]);
        int port = args.Length > 1 ? int.Parse(args[1]) : 8090;
        asp = (AspHost)ApplicationHost.CreateApplicationHost(typeof(AspHost), VDir, siteDir);
        var listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start();
        Console.WriteLine("TMSG local server (IIS/ASP.NET build)");
        Console.WriteLine("  Site folder: " + siteDir);
        Console.WriteLine("  Open:        http://localhost:" + port + VDir + "/");
        Console.WriteLine("  Chinese:     http://localhost:" + port + VDir + "/zh/");
        Console.WriteLine("  Admin:       http://localhost:" + port + VDir + "/admin");
        while (true)
        {
            var client = listener.AcceptTcpClient();
            var t = new Thread(() => { try { Handle(client); } catch (IOException) { } catch (Exception e) { Console.WriteLine("error: " + e.Message); } finally { client.Close(); } });
            t.IsBackground = true;
            t.Start();
        }
    }

    static void Handle(TcpClient client)
    {
        var stream = client.GetStream();
        stream.ReadTimeout = 15000;
        // read headers
        var buf = new List<byte>();
        int b;
        while ((b = stream.ReadByte()) != -1)
        {
            buf.Add((byte)b);
            int n = buf.Count;
            if (n >= 4 && buf[n - 4] == 13 && buf[n - 3] == 10 && buf[n - 2] == 13 && buf[n - 1] == 10) break;
            if (n > 65536) return;
        }
        if (buf.Count == 0) return;
        var lines = Encoding.ASCII.GetString(buf.ToArray()).Split(new[] { "\r\n" }, StringSplitOptions.None);
        var first = lines[0].Split(' ');
        if (first.Length < 2) return;
        string method = first[0], target = first[1];
        var headers = new List<string[]>();
        int contentLength = 0;
        foreach (var line in lines.Skip(1))
        {
            int i = line.IndexOf(':');
            if (i <= 0) continue;
            string k = line.Substring(0, i).Trim(), v = line.Substring(i + 1).Trim();
            headers.Add(new[] { k, v });
            if (k.Equals("Content-Length", StringComparison.OrdinalIgnoreCase)) contentLength = int.Parse(v);
        }
        byte[] body = null;
        if (contentLength > 0)
        {
            body = new byte[contentLength];
            int read = 0;
            while (read < contentLength) { int got = stream.Read(body, read, contentLength - read); if (got <= 0) break; read += got; }
        }

        if (Environment.GetEnvironmentVariable("TMSG_DEBUG") == "1") Console.WriteLine("  <- " + method + " " + target + "  " + string.Join(" | ", headers.Select(x => x[0] + "=" + x[1])));
        string path = target.Split('?')[0];
        string query = target.Contains("?") ? target.Substring(target.IndexOf('?') + 1) : "";
        string decoded = Uri.UnescapeDataString(path);

        if (decoded == "/" || decoded == "") { Redirect(stream, VDir + "/"); return; }
        if (!decoded.StartsWith(VDir + "/") && decoded != VDir) { Send(stream, 404, "text/plain", Encoding.UTF8.GetBytes("Not found. Open " + VDir + "/"), null); return; }
        string rel = decoded == VDir ? "" : decoded.Substring(VDir.Length + 1);

        // Same rules as web.config
        if (Regex.IsMatch(rel, @"^(data|tools)(/|$)|^app\.html$|\.config$", RegexOptions.IgnoreCase)) { Send(stream, 403, "text/plain", Encoding.UTF8.GetBytes("Forbidden"), null); Log(method, decoded, 403); return; }
        if (Regex.IsMatch(rel, @"^uploads/.*\.(ashx|aspx|asmx|asax|asp|axd|cshtml|php\d?|exe|dll|config)$", RegexOptions.IgnoreCase)) { Send(stream, 403, "text/plain", Encoding.UTF8.GetBytes("Forbidden"), null); return; }

        string r = null;
        if (Regex.IsMatch(rel, @"^api/content\.php$", RegexOptions.IgnoreCase)) r = "content";
        else if (Regex.IsMatch(rel, @"^api/contact\.php$", RegexOptions.IgnoreCase)) r = "contact";
        else if (Regex.IsMatch(rel, @"^api/admin\.php$", RegexOptions.IgnoreCase)) r = "admin";
        else if (Regex.IsMatch(rel, @"^api/award\.php$", RegexOptions.IgnoreCase)) r = "award";
        else if (Regex.IsMatch(rel, @"^sitemap\.xml$", RegexOptions.IgnoreCase)) { r = "sitemap"; query = ""; }
        else
        {
            string file = Path.GetFullPath(Path.Combine(siteDir, rel.Replace('/', Path.DirectorySeparatorChar)));
            if (rel.Length > 0 && file.StartsWith(siteDir) && File.Exists(file) && !file.EndsWith(".ashx", StringComparison.OrdinalIgnoreCase))
            {
                string mime;
                if (!Mime.TryGetValue(Path.GetExtension(file), out mime)) mime = "application/octet-stream";
                Send(stream, 200, mime, File.ReadAllBytes(file), null);
                Log(method, decoded, 200);
                return;
            }
            r = "page";
        }

        // Like IIS URL Rewrite: call tmsg.ashx?r=..., original URL in X-Original-URL
        headers.RemoveAll(x => x[0].Equals("X-Original-URL", StringComparison.OrdinalIgnoreCase));
        headers.Add(new[] { "X-Original-URL", target });
        string q = "r=" + r + (query.Length > 0 ? "&" + query : "");
        var res = asp.Process(method, q, body, headers.ToArray(), ((IPEndPoint)client.Client.RemoteEndPoint).Address.ToString());
        int status = (int)res[0];
        var respHeaders = ((string[][])res[1]).ToList();
        var respBody = (byte[])res[2];
        SendRaw(stream, status, respHeaders, respBody);
        Log(method, decoded + (r == "page" ? "" : "  [" + r + "]"), status);
    }

    static void Log(string method, string path, int status)
    {
        Console.WriteLine(DateTime.Now.ToString("HH:mm:ss") + "  " + status + "  " + method + " " + path);
    }

    static void Redirect(Stream s, string to)
    {
        SendRaw(s, 302, new List<string[]> { new[] { "Location", to } }, new byte[0]);
    }

    static void Send(Stream s, int status, string type, byte[] body, List<string[]> extra)
    {
        var hs = new List<string[]> { new[] { "Content-Type", type }, new[] { "Cache-Control", "no-cache" } };
        if (extra != null) hs.AddRange(extra);
        SendRaw(s, status, hs, body);
    }

    static void SendRaw(Stream s, int status, List<string[]> headers, byte[] body)
    {
        var sb = new StringBuilder();
        sb.Append("HTTP/1.1 ").Append(status).Append(' ').Append(HttpWorkerRequest.GetStatusDescription(status)).Append("\r\n");
        foreach (var hd in headers)
        {
            if (hd[0].Equals("Content-Length", StringComparison.OrdinalIgnoreCase) || hd[0].Equals("Connection", StringComparison.OrdinalIgnoreCase) || hd[0].Equals("Transfer-Encoding", StringComparison.OrdinalIgnoreCase)) continue;
            sb.Append(hd[0]).Append(": ").Append(hd[1]).Append("\r\n");
        }
        sb.Append("Content-Length: ").Append(body.Length).Append("\r\nConnection: close\r\n\r\n");
        var head = Encoding.UTF8.GetBytes(sb.ToString());
        s.Write(head, 0, head.Length);
        s.Write(body, 0, body.Length);
        s.Flush();
    }
}
