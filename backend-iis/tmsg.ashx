<%@ WebHandler Language="C#" Class="Tmsg.Handler" %>
<%@ Assembly Name="System.Web.Extensions, Version=4.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35" %>
/*
 * TMSG website backend for Windows / IIS (ASP.NET 4.x).
 * The IIS equivalent of the PHP backend: IIS compiles this file automatically, so no build step is needed.
 * web.config routes the React app's requests here:
 *   api/content.php -> ?r=content   api/contact.php -> ?r=contact   api/admin.php -> ?r=admin
 *   sitemap.xml     -> ?r=sitemap   every other page -> ?r=page (SEO tags + embedded content)
 * Written for the C# 5 compiler that ASP.NET 4.x uses by default (no newer C# syntax).
 */
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web;
using System.Web.Script.Serialization;

namespace Tmsg
{
    public class Handler : IHttpHandler
    {
        public bool IsReusable { get { return false; } }

        public void ProcessRequest(HttpContext ctx)
        {
            var app = new App(ctx);
            try { app.Run(); }
            catch (Halt) { /* response already written */ }
        }
    }

    class Halt : Exception { }

    class App
    {
        static readonly object FileLock = new object();
        const string HandlerName = "tmsg.ashx";

        readonly HttpContext ctx;
        readonly HttpRequest req;
        readonly HttpResponse res;
        readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 200 };
        readonly string root, dataDir, uploadDir, basePath;
        Dictionary<string, object> cfg;

        public App(HttpContext c)
        {
            ctx = c; req = c.Request; res = c.Response;
            root = Path.GetDirectoryName(req.PhysicalPath);
            dataDir = Path.Combine(root, "data");
            uploadDir = Path.Combine(root, "uploads");
            // URL folder of this install: "" at a domain root, "/demo" in a subfolder.
            string fp = req.FilePath;
            basePath = fp.Substring(0, Math.Max(0, fp.LastIndexOf('/')));
            // Let our own status codes (404 page, JSON errors) through instead of IIS error pages.
            res.TrySkipIisCustomErrors = true;
        }

        public void Run()
        {
            string r = req.QueryString["r"] ?? "page";
            switch (r)
            {
                case "content": Content(); break;
                case "contact": Contact(); break;
                case "admin": Admin(); break;
                case "sitemap": Sitemap(); break;
                case "award": Award(); break;
                default: Page(); break;
            }
        }

        /* ================= config & storage ================= */

        Dictionary<string, object> Config()
        {
            if (cfg != null) return cfg;
            string f = Path.Combine(root, "app-config.config");
            if (!File.Exists(f)) f = Path.Combine(root, "app-config.sample.config");
            cfg = File.Exists(f) ? AsDict(js.DeserializeObject(File.ReadAllText(f, Encoding.UTF8))) : new Dictionary<string, object>();
            return cfg;
        }

        bool ConfigExists() { return File.Exists(Path.Combine(root, "app-config.config")); }

        string Cfg(string key, string def) { object v; return Config().TryGetValue(key, out v) && v != null ? Convert.ToString(v) : def; }

        // Public content: data/content.json (saved by admin) or the shipped data/content.default.json.
        string ContentPath()
        {
            string p = Path.Combine(dataDir, "content.json");
            return File.Exists(p) ? p : Path.Combine(dataDir, "content.default.json");
        }

        Dictionary<string, object> ReadContent()
        {
            string p = ContentPath();
            return File.Exists(p) ? AsDict(js.DeserializeObject(File.ReadAllText(p, Encoding.UTF8))) : new Dictionary<string, object>();
        }

        void AtomicWrite(string path, string text)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string tmp = path + "." + Guid.NewGuid().ToString("N").Substring(0, 8) + ".tmp";
            try
            {
                File.WriteAllText(tmp, text, new UTF8Encoding(false));
                if (File.Exists(path)) File.Replace(tmp, path, null);
                else File.Move(tmp, path);
            }
            catch (Exception e)
            {
                try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
                JsonError("Could not save data. Give the website user write permission on the data folder. (" + e.GetType().Name + ")", 500, null);
            }
        }

        // Private data lives in *.config files: IIS refuses to serve .config files, and web.config blocks data/ too.
        object ReadPrivate(string name)
        {
            string p = Path.Combine(dataDir, name + ".config");
            if (!File.Exists(p)) return null;
            try { return js.DeserializeObject(File.ReadAllText(p, Encoding.UTF8)); } catch { return null; }
        }

        void WritePrivate(string name, object value) { AtomicWrite(Path.Combine(dataDir, name + ".config"), js.Serialize(value)); }

        object UpdatePrivate(string name, Func<object, object> fn)
        {
            lock (FileLock)
            {
                object next = fn(ReadPrivate(name));
                WritePrivate(name, next);
                return next;
            }
        }

        /* ================= http helpers ================= */

        void JsonOut(object data, int status)
        {
            res.Clear();
            res.StatusCode = status;
            res.ContentType = "application/json";
            res.Charset = "utf-8";
            res.AppendHeader("Cache-Control", "no-store");
            res.AppendHeader("X-Content-Type-Options", "nosniff");
            res.Write(js.Serialize(data));
            throw new Halt();
        }

        void JsonError(string msg, int status, object fields)
        {
            var d = new Dictionary<string, object> { { "ok", false }, { "error", msg } };
            if (fields != null) d["fields"] = fields;
            JsonOut(d, status);
        }

        void RequireMethod(string m)
        {
            if (!string.Equals(req.HttpMethod, m, StringComparison.OrdinalIgnoreCase)) JsonError("Method not allowed.", 405, null);
        }

        Dictionary<string, object> InputJson()
        {
            req.InputStream.Position = 0;
            string body;
            using (var sr = new StreamReader(req.InputStream, Encoding.UTF8)) body = sr.ReadToEnd();
            if (body.Trim().Length == 0) return new Dictionary<string, object>();
            try { var d = js.DeserializeObject(body) as Dictionary<string, object>; if (d != null) return d; } catch { }
            JsonError("Invalid JSON body.", 400, null);
            return null;
        }

        string ClientIp() { return req.UserHostAddress ?? "0.0.0.0"; }

        bool IsHttps()
        {
            return req.IsSecureConnection || string.Equals(req.Headers["X-Forwarded-Proto"], "https", StringComparison.OrdinalIgnoreCase);
        }

        void SetCookie(string name, string value, int maxAgeSeconds)
        {
            var sb = new StringBuilder();
            sb.Append(name).Append('=').Append(value).Append("; Path=").Append(basePath).Append("/; HttpOnly; SameSite=Strict");
            if (IsHttps()) sb.Append("; Secure");
            if (maxAgeSeconds >= 0) sb.Append("; Max-Age=").Append(maxAgeSeconds);
            res.AppendHeader("Set-Cookie", sb.ToString());
        }

        string GetCookie(string name)
        {
            var c = req.Cookies[name];
            return c == null ? null : c.Value;
        }

        /* ================= small utils ================= */

        static Dictionary<string, object> AsDict(object o)
        {
            return o as Dictionary<string, object> ?? new Dictionary<string, object>();
        }

        static List<object> AsList(object o)
        {
            var e = o as IEnumerable;
            if (o == null || o is string || e == null) return new List<object>();
            return e.Cast<object>().ToList();
        }

        static string S(Dictionary<string, object> d, string k)
        {
            object v;
            return d != null && d.TryGetValue(k, out v) && v != null ? Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture) : "";
        }

        static bool Flag(Dictionary<string, object> d, string k)
        {
            object v;
            return d != null && d.TryGetValue(k, out v) && v is bool && (bool)v;
        }

        static int ToInt(object o)
        {
            if (o == null) return 0;
            try { return Convert.ToInt32(o, System.Globalization.CultureInfo.InvariantCulture); } catch { return 0; }
        }

        static string Field(object v, int max)
        {
            string s = v == null || v is IDictionary || (v is IEnumerable && !(v is string)) ? "" : Convert.ToString(v).Trim();
            s = Regex.Replace(s, @"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "");
            return s.Length > max ? s.Substring(0, max) : s;
        }

        static string Slugify(string s)
        {
            s = Regex.Replace((s ?? "").Trim(), "[^A-Za-z0-9]+", "-").Trim('-').ToLowerInvariant();
            return s.Length > 0 ? s : "item";
        }

        static string H(string s) { return HttpUtility.HtmlEncode(s ?? ""); }

        static string RandomHex(int bytes)
        {
            var b = new byte[bytes];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(b);
            return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
        }

        static bool SlowEquals(string a, string b)
        {
            if (a == null || b == null) return false;
            int diff = a.Length ^ b.Length;
            for (int i = 0; i < Math.Min(a.Length, b.Length); i++) diff |= a[i] ^ b[i];
            return diff == 0;
        }

        static long Now() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds; }

        /* ================= rate limit ================= */

        bool RateLimit(string bucket, int max, int windowSeconds)
        {
            string key = bucket + ":" + Hmac("ip", ClientIp()).Substring(0, 24);
            long now = Now();
            bool allowed = true;
            UpdatePrivate("ratelimit", delegate (object cur)
            {
                var all = AsDict(cur);
                var next = new Dictionary<string, object>();
                foreach (var kv in all)
                {
                    var keep = AsList(kv.Value).Select(x => Convert.ToInt64(x)).Where(t => t > now - 86400).Cast<object>().ToList();
                    if (keep.Count > 0) next[kv.Key] = keep;
                }
                var hits = next.ContainsKey(key) ? AsList(next[key]).Select(x => Convert.ToInt64(x)).Where(t => t > now - windowSeconds).ToList() : new List<long>();
                if (hits.Count >= max) allowed = false; else hits.Add(now);
                next[key] = hits.Cast<object>().ToList();
                return next;
            });
            return allowed;
        }

        /* ================= auth ================= */

        string Secret()
        {
            lock (FileLock)
            {
                var d = AsDict(ReadPrivate("secret"));
                string s = S(d, "key");
                if (s.Length < 32)
                {
                    s = RandomHex(32);
                    WritePrivate("secret", new Dictionary<string, object> { { "key", s } });
                }
                return s;
            }
        }

        string Hmac(string purpose, string data)
        {
            using (var h = new HMACSHA256(Encoding.UTF8.GetBytes(Secret() + "|" + purpose)))
                return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(data))).Replace("-", "").ToLowerInvariant();
        }

        static string HashPassword(string pw)
        {
            var salt = new byte[16];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(salt);
            using (var kdf = new Rfc2898DeriveBytes(pw, salt, 100000))
                return "pbkdf2$100000$" + Convert.ToBase64String(salt) + "$" + Convert.ToBase64String(kdf.GetBytes(32));
        }

        static bool VerifyPassword(string pw, string stored)
        {
            try
            {
                var p = (stored ?? "").Split('$');
                if (p.Length != 4 || p[0] != "pbkdf2") return false;
                using (var kdf = new Rfc2898DeriveBytes(pw ?? "", Convert.FromBase64String(p[2]), int.Parse(p[1])))
                    return SlowEquals(Convert.ToBase64String(kdf.GetBytes(32)), p[3]);
            }
            catch { return false; }
        }

        Dictionary<string, object> Creds() { return ReadPrivate("admin") as Dictionary<string, object>; }

        // Pre-login cookie that the CSRF token is bound to.
        string PreToken()
        {
            string pre = GetCookie("tmsg_pre");
            if (string.IsNullOrEmpty(pre) || pre.Length != 32)
            {
                pre = RandomHex(16);
                SetCookie("tmsg_pre", pre, -1);
            }
            return pre;
        }

        string Csrf() { return Hmac("csrf", PreToken()); }

        void CheckCsrf()
        {
            if (!SlowEquals(Csrf(), req.Headers["X-CSRF-Token"])) JsonError("Security token expired. Reload the page.", 419, null);
        }

        // Signed session cookie: user|expiry|signature. Changing the password invalidates old sessions.
        string AuthedUser()
        {
            var creds = Creds();
            if (creds == null) return null;
            string c = GetCookie("tmsg_admin");
            if (string.IsNullOrEmpty(c)) return null;
            var p = c.Split('|');
            if (p.Length != 3) return null;
            long exp;
            if (!long.TryParse(p[1], out exp) || exp < Now()) return null;
            string user = HttpUtility.UrlDecode(p[0]);
            if (user != S(creds, "user")) return null;
            if (!SlowEquals(Hmac("session", p[0] + "|" + p[1] + "|" + S(creds, "hash")), p[2])) return null;
            return user;
        }

        void IssueSession(string user, string hash)
        {
            string u = HttpUtility.UrlEncode(user);
            string exp = (Now() + 8 * 3600).ToString();
            SetCookie("tmsg_admin", u + "|" + exp + "|" + Hmac("session", u + "|" + exp + "|" + hash), 8 * 3600);
        }

        /* ================= API: content ================= */

        // Award images (data/awards/, never served directly): only while "Name the awards" is ticked,
        // i.e. after public use of the named awards and images has been cleared.
        void Award()
        {
            string f = req.QueryString["f"] ?? "";
            var c = ReadContent();
            var settings = AsDict(c.ContainsKey("settings") ? c["settings"] : null);
            string file = Path.Combine(dataDir, "awards", f);
            if (!Flag(settings, "showNamedAwards") || !Regex.IsMatch(f, @"^[a-z0-9-]+\.(jpg|jpeg|png|webp)$") || !File.Exists(file))
            {
                res.StatusCode = 404;
                res.AppendHeader("Cache-Control", "no-store");
                res.ContentType = "text/plain";
                res.Write("Not found");
                return;
            }
            string ext = Path.GetExtension(f).ToLowerInvariant();
            res.ContentType = ext == ".png" ? "image/png" : ext == ".webp" ? "image/webp" : "image/jpeg";
            res.AppendHeader("Cache-Control", "public, max-age=3600");
            res.AppendHeader("X-Content-Type-Options", "nosniff");
            res.BinaryWrite(File.ReadAllBytes(file)); // small images; works on every host (TransmitFile is not supported everywhere)
        }

        void Content()
        {
            RequireMethod("GET");
            // Public copy: unpublished (draft) profiles never leave the server. The admin loads the full copy via admin?action=content.
            string text = js.Serialize(PublicContent(ReadContent()));
            string etag;
            using (var md5 = MD5.Create()) etag = "\"" + BitConverter.ToString(md5.ComputeHash(Encoding.UTF8.GetBytes(text))).Replace("-", "") + "\"";
            res.AppendHeader("ETag", etag);
            res.AppendHeader("Cache-Control", "no-cache");
            if (req.Headers["If-None-Match"] == etag) { res.StatusCode = 304; return; }
            res.ContentType = "application/json";
            res.Charset = "utf-8";
            res.Write(text);
        }

        /* ================= API: contact ================= */

        void Contact()
        {
            RequireMethod("POST");
            var input = InputJson();
            object hp;
            if (input.TryGetValue("website", out hp) && Field(hp, 200).Length > 0) JsonOut(new Dictionary<string, object> { { "ok", true } }, 200);

            Func<string, int, string> f = (k, max) => { object v; return input.TryGetValue(k, out v) ? Field(v, max) : ""; };
            var data = new Dictionary<string, object>
            {
                { "name", f("name", 120) }, { "email", f("email", 160) }, { "phone", f("phone", 60) },
                { "company", f("company", 160) }, { "country", f("country", 80) }, { "service", f("service", 160) },
                { "mark", f("mark", 160) }, { "jurisdictions", f("jurisdictions", 300) }, { "message", f("message", 5000) },
                { "lang", f("lang", 5) == "zh" ? "zh" : "en" },
            };
            bool zh = (string)data["lang"] == "zh";
            Func<string, string, string> msg = (en, cn) => zh ? cn : en;

            var errors = new Dictionary<string, object>();
            if (((string)data["name"]).Length < 2) errors["name"] = msg("Please enter your name.", "请输入您的姓名。");
            if (!Regex.IsMatch((string)data["email"], @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) errors["email"] = msg("Please enter a valid email address.", "请输入有效的电子邮箱地址。");
            if (((string)data["message"]).Length < 5 && ((string)data["mark"]).Length == 0) errors["message"] = msg("Tell us a little about what you need.", "请简要说明您的需求。");
            if (errors.Count > 0) JsonError(msg("Please check the highlighted fields.", "请检查标红的字段。"), 422, errors);

            if (!RateLimit("contact", 5, 3600)) JsonError(msg("Too many messages from your network. Please try again later or call us.", "您的网络提交次数过多，请稍后再试或直接致电我们。"), 429, null);

            var inquiry = new Dictionary<string, object>(data);
            inquiry["id"] = RandomHex(6);
            inquiry["created"] = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");
            inquiry["ip"] = ClientIp();
            inquiry["status"] = "new";
            inquiry["notes"] = "";

            UpdatePrivate("inquiries", delegate (object cur)
            {
                var list = AsList(cur);
                list.Insert(0, inquiry);
                return list.Take(5000).ToList();
            });

            // Record the e-mail outcome on the inquiry so the admin can see whether delivery to the notify address worked.
            string mailStatus = SendNotification(data, (string)inquiry["created"]);
            string inqId = (string)inquiry["id"];
            UpdatePrivate("inquiries", delegate (object cur)
            {
                var list = AsList(cur);
                foreach (var row in list.Select(AsDict)) if (S(row, "id") == inqId) row["mail"] = mailStatus;
                return list;
            });
            JsonOut(new Dictionary<string, object> { { "ok", true }, { "id", inquiry["id"] } }, 200);
        }

        // Best effort: needs smtp_host in app-config.config (or <system.net><mailSettings> on the server).
        // Returns "sent", "not configured" or "failed: <reason>" (no credentials in the text).
        string SendNotification(Dictionary<string, object> data, string created)
        {
            string to = Cfg("notify_email", "");
            if (to.Length == 0) return "not configured (notify_email empty)";
            if (Cfg("smtp_host", "").Length == 0 && System.Configuration.ConfigurationManager.GetSection("system.net/mailSettings/smtp") == null) return "not configured (smtp_host empty)";
            try
            {
                var body = new StringBuilder();
                foreach (var kv in data) if (Convert.ToString(kv.Value).Length > 0) body.Append(char.ToUpper(kv.Key[0]) + kv.Key.Substring(1)).Append(": ").Append(kv.Value).Append("\n");
                body.Append("\nReceived: ").Append(created).Append(" (UTC)");
                string mark = (string)data["mark"];
                var m = new MailMessage(Cfg("mail_from", "no-reply@localhost"), to)
                {
                    Subject = "New website inquiry" + (mark.Length > 0 ? " - mark \"" + mark + "\"" : "") + " from " + data["name"],
                    Body = body.ToString(),
                    BodyEncoding = Encoding.UTF8,
                    SubjectEncoding = Encoding.UTF8,
                };
                m.ReplyToList.Add(new MailAddress((string)data["email"]));
                string host = Cfg("smtp_host", "");
                var smtp = host.Length > 0 ? new SmtpClient(host, ToInt(Cfg("smtp_port", "587"))) : new SmtpClient();
                if (host.Length > 0)
                {
                    smtp.EnableSsl = Cfg("smtp_ssl", "true") != "false";
                    if (Cfg("smtp_user", "").Length > 0) smtp.Credentials = new System.Net.NetworkCredential(Cfg("smtp_user", ""), Cfg("smtp_pass", ""));
                }
                smtp.Timeout = 10000;
                smtp.Send(m);
                return "sent";
            }
            catch (Exception e)
            {
                // The inquiry is already saved in the admin panel; keep a short reason for the admin.
                string reason = e.GetBaseException().Message;
                return "failed: " + (reason.Length > 160 ? reason.Substring(0, 160) : reason);
            }
        }

        /* ================= API: admin ================= */

        void Admin()
        {
            string action = req.QueryString["action"] ?? "status";
            var creds = Creds();
            bool needsSetup = creds == null || S(creds, "hash").Length == 0;
            string user = AuthedUser();

            switch (action)
            {
                case "status":
                    JsonOut(new Dictionary<string, object>
                    {
                        { "ok", true }, { "needsSetup", needsSetup }, { "configMissing", !ConfigExists() },
                        { "configFile", "app-config.config" }, { "configSample", "app-config.sample.config" },
                        { "authed", user != null }, { "user", user }, { "csrf", Csrf() },
                    }, 200);
                    break;

                case "setup":
                {
                    RequireMethod("POST");
                    if (!needsSetup) JsonError("Admin account already exists.", 403, null);
                    // Only the server owner can create app-config.config, so strangers cannot claim a fresh install.
                    if (!ConfigExists()) JsonError("Create app-config.config on the server first (copy app-config.sample.config).", 403, null);
                    CheckCsrf();
                    var input = InputJson();
                    string pw = input.ContainsKey("password") ? Convert.ToString(input["password"]) : "";
                    if (pw.Length < 10) JsonError("Use at least 10 characters.", 422, null);
                    string u = Field(input.ContainsKey("username") ? input["username"] : Cfg("admin_user", "admin"), 60);
                    if (u.Length == 0) u = "admin";
                    string hash = HashPassword(pw);
                    WritePrivate("admin", new Dictionary<string, object> { { "user", u }, { "hash", hash } });
                    IssueSession(u, hash);
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "authed", true }, { "user", u }, { "csrf", Csrf() } }, 200);
                    break;
                }

                case "login":
                {
                    RequireMethod("POST");
                    if (needsSetup) JsonError("Create the admin password first.", 409, null);
                    CheckCsrf();
                    if (!RateLimit("login", 8, 900)) JsonError("Too many attempts. Wait 15 minutes and try again.", 429, null);
                    var input = InputJson();
                    string u = input.ContainsKey("username") ? Convert.ToString(input["username"]) : "";
                    string pw = input.ContainsKey("password") ? Convert.ToString(input["password"]) : "";
                    bool userOk = SlowEquals(u, S(creds, "user"));
                    bool passOk = VerifyPassword(pw, S(creds, "hash"));
                    if (!userOk || !passOk)
                    {
                        System.Threading.Thread.Sleep(400);
                        JsonError("Incorrect username or password.", 401, null);
                    }
                    IssueSession(S(creds, "user"), S(creds, "hash"));
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "authed", true }, { "user", S(creds, "user") }, { "csrf", Csrf() } }, 200);
                    break;
                }

                case "logout":
                    RequireMethod("POST");
                    SetCookie("tmsg_admin", "", 0);
                    JsonOut(new Dictionary<string, object> { { "ok", true } }, 200);
                    break;
            }

            /* ----- everything below requires a signed-in admin ----- */
            if (user == null) JsonError("Please sign in.", 401, null);
            if (!string.Equals(req.HttpMethod, "GET", StringComparison.OrdinalIgnoreCase)) CheckCsrf();
            IssueSession(user, S(creds, "hash")); // sliding 8h session

            switch (action)
            {
                case "password":
                {
                    RequireMethod("POST");
                    var input = InputJson();
                    if (!VerifyPassword(input.ContainsKey("current") ? Convert.ToString(input["current"]) : "", S(creds, "hash"))) JsonError("Current password is incorrect.", 422, null);
                    string next = input.ContainsKey("next") ? Convert.ToString(input["next"]) : "";
                    if (next.Length < 10) JsonError("Use at least 10 characters.", 422, null);
                    string hash = HashPassword(next);
                    WritePrivate("admin", new Dictionary<string, object> { { "user", S(creds, "user") }, { "hash", hash } });
                    IssueSession(S(creds, "user"), hash);
                    JsonOut(new Dictionary<string, object> { { "ok", true } }, 200);
                    break;
                }

                case "content":
                    RequireMethod("GET");
                    res.AppendHeader("Cache-Control", "no-store");
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "content", ReadContent() } }, 200);
                    break;

                case "inquiries":
                    RequireMethod("GET");
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "items", AsList(ReadPrivate("inquiries")) } }, 200);
                    break;

                case "inquiry":
                {
                    RequireMethod("POST");
                    var input = InputJson();
                    string id = input.ContainsKey("id") ? Convert.ToString(input["id"]) : "";
                    var statuses = new[] { "new", "in-progress", "done", "spam" };
                    var list = UpdatePrivate("inquiries", delegate (object cur)
                    {
                        var l = AsList(cur);
                        foreach (var item in l)
                        {
                            var q = AsDict(item);
                            if (S(q, "id") != id) continue;
                            if (input.ContainsKey("status") && statuses.Contains(Convert.ToString(input["status"]))) q["status"] = Convert.ToString(input["status"]);
                            if (input.ContainsKey("notes")) q["notes"] = Field(input["notes"], 5000);
                        }
                        return l;
                    });
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "items", list } }, 200);
                    break;
                }

                case "inquiry-delete":
                {
                    RequireMethod("POST");
                    var input = InputJson();
                    string id = input.ContainsKey("id") ? Convert.ToString(input["id"]) : "";
                    var list = UpdatePrivate("inquiries", delegate (object cur) { return AsList(cur).Where(x => S(AsDict(x), "id") != id).ToList(); });
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "items", list } }, 200);
                    break;
                }

                case "save":
                {
                    RequireMethod("POST");
                    var input = InputJson();
                    string section = input.ContainsKey("section") ? Convert.ToString(input["section"]) : "";
                    object value = input.ContainsKey("value") ? input["value"] : null;
                    var allowed = new[] { "settings", "pages", "services", "team", "categories" };
                    if (!allowed.Contains(section) || value == null || value is string) JsonError("Unknown section.", 422, null);
                    var content = ReadContent();
                    content[section] = Normalize(section, value);
                    string path = Path.Combine(dataDir, "content.json");
                    lock (FileLock)
                    {
                        if (File.Exists(path)) File.Copy(path, Path.Combine(dataDir, "content.backup.json"), true);
                        AtomicWrite(path, js.Serialize(content));
                    }
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "content", content } }, 200);
                    break;
                }

                case "upload":
                {
                    RequireMethod("POST");
                    var file = req.Files["file"];
                    if (file == null || file.ContentLength == 0) JsonError("Upload failed.", 422, null);
                    if (file.ContentLength > ToInt(Cfg("max_upload", "5242880"))) JsonError("Image is too large.", 422, null);
                    var head = new byte[12];
                    file.InputStream.Read(head, 0, 12);
                    file.InputStream.Position = 0;
                    string ext = ImageExt(head);
                    if (ext == null) JsonError("Only JPG, PNG, GIF or WEBP images are allowed.", 422, null);
                    string year = DateTime.UtcNow.ToString("yyyy");
                    string dir = Path.Combine(uploadDir, year);
                    string name = DateTime.UtcNow.ToString("yyyyMMdd-HHmmss") + "-" + RandomHex(3) + "." + ext;
                    try { Directory.CreateDirectory(dir); file.SaveAs(Path.Combine(dir, name)); }
                    catch { JsonError("Could not save image. Give the website user write permission on the uploads folder.", 500, null); }
                    JsonOut(new Dictionary<string, object> { { "ok", true }, { "url", "uploads/" + year + "/" + name } }, 200);
                    break;
                }

                case "backup":
                    RequireMethod("GET");
                    res.ContentType = "application/json";
                    res.Charset = "utf-8";
                    res.AppendHeader("Content-Disposition", "attachment; filename=\"tmsg-content-" + DateTime.UtcNow.ToString("yyyy-MM-dd") + ".json\"");
                    res.Write(js.Serialize(ReadContent()));
                    throw new Halt();
            }
            JsonError("Unknown action.", 404, null);
        }

        static string ImageExt(byte[] b)
        {
            if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return "jpg";
            if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return "png";
            if (b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x38) return "gif";
            if (b[0] == 0x52 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x46 && b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50) return "webp";
            return null;
        }

        object Normalize(string section, object value)
        {
            if (section == "services" || section == "team")
            {
                string titleKey = section == "services" ? "title" : "name";
                var rows = AsList(value).Select(AsDict).ToList();
                int maxId = rows.Select(r => ToInt(r.ContainsKey("id") ? r["id"] : null)).DefaultIfEmpty(0).Max();
                var seen = new HashSet<string>();
                var outList = new List<object>();
                foreach (var row in rows)
                {
                    string title = Field(row.ContainsKey(titleKey) ? row[titleKey] : null, 200);
                    if (title.Length == 0) continue;
                    row[titleKey] = title;
                    int id = ToInt(row.ContainsKey("id") ? row["id"] : null);
                    if (id == 0) id = ++maxId;
                    row["id"] = id;
                    string slug = Slugify(S(row, "slug").Length > 0 ? S(row, "slug") : title);
                    while (seen.Contains(slug)) slug += "-" + id;
                    seen.Add(slug);
                    row["slug"] = slug;
                    row["sort"] = outList.Count;
                    object fv;
                    row["featured"] = row.TryGetValue("featured", out fv) && fv is bool && (bool)fv;
                    outList.Add(row);
                }
                return outList;
            }
            if (section == "categories")
            {
                return AsList(value).Select(AsDict)
                    .Select(c => (object)new Dictionary<string, object>
                    {
                        { "key", Slugify(S(c, "key").Length > 0 ? S(c, "key") : S(c, "label")) },
                        { "label", Field(S(c, "label"), 80) },
                        { "label_zh", Field(S(c, "label_zh"), 80) },
                    })
                    .Where(c => S((Dictionary<string, object>)c, "label").Length > 0).ToList();
            }
            return value;
        }

        /* ================= sitemap ================= */

        string SiteUrl()
        {
            string u = Cfg("site_url", "").TrimEnd('/');
            if (u.Length > 0) return u;
            return (IsHttps() ? "https" : "http") + "://" + req.Url.Host + (req.Url.IsDefaultPort ? "" : ":" + req.Url.Port) + basePath;
        }

        void Sitemap()
        {
            var c = ReadContent();
            string b = SiteUrl();
            var urls = new List<string> { "/", "/about", "/why-choose-us", "/services", "/team", "/contact" };
            var cpages = AsDict(c.ContainsKey("pages") ? c["pages"] : null);
            foreach (var kv in new[] { new[] { "cases", "/case-studies" }, new[] { "network", "/global-network" }, new[] { "insights", "/insights" } })
                if (cpages.ContainsKey(kv[0]) && !Flag(AsDict(cpages[kv[0]]), "draft")) urls.Add(kv[1]);
            if (cpages.ContainsKey("insights") && !Flag(AsDict(cpages["insights"]), "draft"))
                foreach (var a in AsList(AsDict(cpages["insights"]).ContainsKey("articles") ? AsDict(cpages["insights"])["articles"] : null)) urls.Add("/insights/" + S(AsDict(a), "slug"));
            foreach (var s in AsList(c.ContainsKey("services") ? c["services"] : null)) urls.Add("/services/" + S(AsDict(s), "slug"));
            foreach (var p in AsList(c.ContainsKey("team") ? c["team"] : null)) if (!Flag(AsDict(p), "draft")) urls.Add("/team/" + S(AsDict(p), "slug"));
            string mod = File.GetLastWriteTimeUtc(ContentPath()).ToString("yyyy-MM-dd");
            var sb = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
            foreach (var u in urls)
                foreach (var prefix in new[] { "", "/zh" })
                    sb.Append("  <url><loc>").Append(SecurityElementEscape(b + prefix + (prefix.Length > 0 && u == "/" ? "/" : u))).Append("</loc><lastmod>").Append(mod).Append("</lastmod></url>\n");
            sb.Append("</urlset>\n");
            res.ContentType = "application/xml";
            res.Charset = "utf-8";
            res.Write(sb.ToString());
        }

        static string SecurityElementEscape(string s) { return System.Security.SecurityElement.Escape(s); }

        /* ================= page (front controller) ================= */

        static object LocalizeZh(object v)
        {
            var d = v as Dictionary<string, object>;
            if (d != null)
            {
                var o = new Dictionary<string, object>();
                foreach (var kv in d)
                {
                    if (kv.Key.EndsWith("_zh")) continue;
                    object zh;
                    string zs = d.TryGetValue(kv.Key + "_zh", out zh) ? zh as string : null;
                    o[kv.Key] = !string.IsNullOrWhiteSpace(zs) ? zs : LocalizeZh(kv.Value);
                }
                return o;
            }
            if (v is IEnumerable && !(v is string)) return AsList(v).Select(LocalizeZh).ToList();
            return v;
        }

        // Site content without unpublished (draft) team profiles — what visitors may see.
        static Dictionary<string, object> PublicContent(Dictionary<string, object> c)
        {
            var o = new Dictionary<string, object>(c);
            o["team"] = AsList(c.ContainsKey("team") ? c["team"] : null).Select(AsDict).Where(m => !Flag(m, "draft")).Cast<object>().ToList();
            // Named awards stay private until "Name the awards" is ticked (public attribution cleared).
            var settings = AsDict(c.ContainsKey("settings") ? c["settings"] : null);
            var pages = AsDict(c.ContainsKey("pages") ? c["pages"] : null);
            if (!Flag(settings, "showNamedAwards") && pages.ContainsKey("about"))
            {
                var about = new Dictionary<string, object>(AsDict(pages["about"]));
                if (about.ContainsKey("awards"))
                {
                    var aw = new Dictionary<string, object>(AsDict(about["awards"]));
                    foreach (var k in new[] { "intro", "intro_zh", "items", "groups" }) aw.Remove(k);
                    about["awards"] = aw;
                }
                var np = new Dictionary<string, object>(pages);
                np["about"] = about;
                o["pages"] = np;
            }
            return o;
        }

        // Crawlable text for structured pages (case studies, network regions, insights articles).
        static string PageExtrasHtml(Dictionary<string, object> page, string L)
        {
            var sb = new StringBuilder();
            foreach (var it in AsList(page.ContainsKey("items") ? page["items"] : null).Select(AsDict))
                sb.Append("<h2>").Append(H(S(it, "title"))).Append("</h2><p>").Append(H(S(it, "text"))).Append("</p>");
            var regions = AsList(page.ContainsKey("regions") ? page["regions"] : null).Select(AsDict).Select(r => "<li>" + H(S(r, "label")) + "</li>").ToList();
            if (regions.Count > 0) sb.Append("<ul>").Append(string.Join("", regions)).Append("</ul>");
            foreach (var a in AsList(page.ContainsKey("articles") ? page["articles"] : null).Select(AsDict))
            {
                sb.Append("<h2><a href=\"").Append(L).Append("insights/").Append(H(S(a, "slug"))).Append("\">").Append(H(S(a, "title"))).Append("</a></h2><p>").Append(H(S(a, "text"))).Append("</p>");
                if (S(a, "service").Length > 0) sb.Append("<p><a href=\"").Append(L).Append("services/").Append(H(S(a, "service"))).Append("\">").Append(H(S(a, "serviceLabel"))).Append("</a></p>");
            }
            if (S(page, "note").Length > 0) sb.Append("<p>").Append(H(S(page, "note"))).Append("</p>");
            return sb.ToString();
        }

        static string Excerpt(string html, int len)
        {
            string t = HttpUtility.HtmlDecode(Regex.Replace(html ?? "", "<[^>]+>", " "));
            t = Regex.Replace(t, @"\s+", " ").Trim();
            if (t.Length <= len) return t;
            string cut = t.Substring(0, len);
            int sp = cut.LastIndexOf(' ');
            if (sp > len * 0.6) cut = cut.Substring(0, sp); // Latin: word boundary. Chinese: no spaces, cut at length.
            return cut + "…";
        }

        void Page()
        {
            var raw = ReadContent();

            // The visitor's original URL (IIS URL Rewrite puts it in X-Original-URL).
            string original = req.ServerVariables["HTTP_X_ORIGINAL_URL"];
            if (string.IsNullOrEmpty(original)) original = req.RawUrl;
            string path = HttpUtility.UrlDecode((original ?? "/").Split('?')[0]);
            if (basePath.Length > 0 && path.StartsWith(basePath, StringComparison.OrdinalIgnoreCase)) path = path.Substring(basePath.Length);
            path = "/" + path.Trim('/');

            string lang = "en";
            if (path == "/zh" || path.StartsWith("/zh/")) { lang = "zh"; path = "/" + path.Substring(3).Trim('/'); }
            Func<string, string, string> tr = (en, zh) => lang == "zh" ? zh : en;
            string L = lang == "zh" ? "zh/" : "";

            if (lang == "en") LegacyRedirect(path, raw);
            RenamedServiceRedirect(path, raw, lang == "zh" ? "/zh" : "");

            var content = lang == "zh" ? AsDict(LocalizeZh(raw)) : raw;
            var settings = AsDict(content.ContainsKey("settings") ? content["settings"] : null);
            var services = AsList(content.ContainsKey("services") ? content["services"] : null).Select(AsDict).ToList();
            // Draft (unapproved) profiles are never public; there is no preview bypass.
            var team = AsList(content.ContainsKey("team") ? content["team"] : null).Select(AsDict).Where(m => !Flag(m, "draft")).ToList();
            var pages = AsDict(content.ContainsKey("pages") ? content["pages"] : null);

            string site = S(settings, "siteName").Length > 0 ? S(settings, "siteName") : "Trademark Global Search, LLC";
            string title = site + " — " + S(settings, "heroTitle");
            string desc = S(settings, "description");
            var banners = AsList(settings.ContainsKey("banners") ? settings["banners"] : null);
            string image = banners.Count > 0 ? Convert.ToString(banners[0]) : "";
            string body = "";
            int status = 200;
            bool noindex = false;
            var seg = path.Trim('/').Split('/');
            string s0 = seg[0], s1 = seg.Length > 1 ? seg[1] : "";

            switch (s0)
            {
                case "":
                    body = "<h1>" + H(S(settings, "heroTitle")) + "</h1><p>" + H(desc) + "</p><ul>"
                        + string.Join("", services.Select(s => "<li><a href=\"" + L + "services/" + H(S(s, "slug")) + "\">" + H(S(s, "title")) + "</a></li>")) + "</ul>";
                    break;
                case "about":
                case "why-choose-us":
                case "contact":
                case "case-studies":
                case "global-network":
                case "insights":
                {
                    var keys = new Dictionary<string, string> { { "about", "about" }, { "why-choose-us", "why" }, { "contact", "contact" }, { "case-studies", "cases" }, { "global-network", "network" }, { "insights", "insights" } };
                    string key = keys[s0];
                    if (!pages.ContainsKey(key)) { status = 404; break; }
                    var page = AsDict(pages[key]);
                    if (Flag(page, "draft")) noindex = true; // staging-only until approved
                    if (s0 == "insights" && s1.Length > 0)
                    {
                        // Full article: /insights/<slug>; earlier anchor slugs redirect permanently.
                        var arts = AsList(page.ContainsKey("articles") ? page["articles"] : null).Select(AsDict).ToList();
                        var art = arts.FirstOrDefault(x => S(x, "slug") == s1);
                        if (art == null)
                        {
                            var moved = arts.FirstOrDefault(x => AsList(x.ContainsKey("oldSlugs") ? x["oldSlugs"] : null).Any(o => Convert.ToString(o) == s1));
                            if (moved != null) { res.StatusCode = 301; res.RedirectLocation = basePath + "/" + L + "insights/" + S(moved, "slug"); throw new Halt(); }
                            status = 404; break;
                        }
                        title = S(art, "title") + " | " + site;
                        desc = S(art, "text");
                        body = "<article><h1>" + H(S(art, "title")) + "</h1><p>" + H(S(art, "author")) + " · <time datetime=\"" + H(S(art, "date")) + "\">" + H(S(art, "date")) + "</time></p><p>" + H(S(art, "text")) + "</p>" + S(art, "body")
                            + "<p>" + H(S(art, "disclaimer")) + "</p>"
                            + (S(art, "service").Length > 0 ? "<p><a href=\"" + L + "services/" + H(S(art, "service")) + "\">" + H(S(art, "serviceLabel")) + "</a></p>" : "")
                            + "<ul>" + string.Join("", AsList(art.ContainsKey("references") ? art["references"] : null).Select(u => "<li><a href=\"" + H(Convert.ToString(u)) + "\" rel=\"noopener\">" + H(Convert.ToString(u)) + "</a></li>")) + "</ul></article>";
                        break;
                    }
                    title = S(page, "title") + " | " + site;
                    string ex = Excerpt(S(page, "body"), 160);
                    if (S(page, "summary").Length > 0) ex = S(page, "summary");
                    if (ex.Length > 0) desc = ex;
                    body = "<h1>" + H(S(page, "title")) + "</h1>" + S(page, "body") + PageExtrasHtml(page, L);
                    break;
                }
                case "services":
                    if (s1.Length > 0)
                    {
                        var s = services.FirstOrDefault(x => S(x, "slug") == s1);
                        if (s == null) { status = 404; break; }
                        title = S(s, "title") + " | " + site;
                        desc = S(s, "summary").Length > 0 ? S(s, "summary") : Excerpt(S(s, "body"), 160);
                        if (S(s, "image").Length > 0) image = S(s, "image");
                        body = "<h1>" + H(S(s, "title")) + "</h1>" + S(s, "body");
                    }
                    else
                    {
                        int n = services.Count;
                        title = tr("Trademark Services", "商标服务") + " | " + site;
                        desc = tr("Search, registration, prosecution and enforcement of trademarks worldwide — " + n + " specialised services.", "全球商标检索、注册、审查答辩与执法维权——" + n + "项专业服务。");
                        body = "<h1>" + tr("Services", "服务项目") + "</h1><ul>" + string.Join("", services.Select(x => "<li><a href=\"" + L + "services/" + H(S(x, "slug")) + "\">" + H(S(x, "title")) + "</a> — " + H(S(x, "summary")) + "</li>")) + "</ul>";
                    }
                    break;
                case "team":
                    if (s1.Length > 0)
                    {
                        var p = team.FirstOrDefault(x => S(x, "slug") == s1);
                        if (p == null) { status = 404; break; }
                        title = S(p, "name") + " — " + (S(p, "role").Length > 0 ? S(p, "role") : tr("Professional", "专业人员")) + " | " + site;
                        desc = Excerpt(S(p, "bio"), 160);
                        if (S(p, "image").Length > 0) image = S(p, "image");
                        body = "<h1>" + H(S(p, "name")) + "</h1><p>" + H(S(p, "role") + " · " + S(p, "region")) + "</p>" + S(p, "bio");
                    }
                    else
                    {
                        int n = team.Count;
                        title = tr("Team", "团队") + " | " + site;
                        desc = tr("Experienced trademark practitioners across " + n + " jurisdictions.", "覆盖" + n + "个法域的资深商标从业团队。");
                        body = "<h1>" + tr("Team", "团队") + "</h1><ul>" + string.Join("", team.Select(x => "<li><a href=\"" + L + "team/" + H(S(x, "slug")) + "\">" + H(S(x, "name")) + "</a> — " + H(S(x, "region")) + "</li>")) + "</ul>";
                    }
                    break;
                case "admin":
                    title = tr("Admin", "管理后台") + " | " + site;
                    noindex = true;
                    break;
                default:
                    status = 404;
                    break;
            }
            if (status == 404) { title = tr("Page not found", "页面未找到") + " | " + site; noindex = true; }
            // Staging: keep the whole site out of search engines until "Allow search engines" is ticked in Admin → Site settings.
            if (!Flag(AsDict(raw.ContainsKey("settings") ? raw["settings"] : null), "searchIndexing")) { noindex = true; res.AppendHeader("X-Robots-Tag", "noindex"); }

            string tplPath = Path.Combine(root, "app.html");
            if (!File.Exists(tplPath))
            {
                res.StatusCode = 500;
                res.Write("app.html is missing — upload all files of the package.");
                throw new Halt();
            }
            string tpl = File.ReadAllText(tplPath, Encoding.UTF8);

            string baseUrl = SiteUrl();
            Func<string, string> abs = u => u.Length == 0 ? "" : Regex.IsMatch(u, "^https?://") ? u : baseUrl + "/" + u.TrimStart('/');
            Func<string, string> urlIn = l => baseUrl + (l == "zh" ? "/zh" : "") + (path == "/" ? "/" : path);

            var head = new List<string>
            {
                "<title>" + H(title) + "</title>",
                "<meta name=\"description\" content=\"" + H(desc) + "\">",
                noindex ? "<meta name=\"robots\" content=\"noindex\">" : "<link rel=\"canonical\" href=\"" + H(urlIn(lang)) + "\">",
            };
            if (!noindex)
            {
                head.Add("<link rel=\"alternate\" hreflang=\"en\" href=\"" + H(urlIn("en")) + "\">");
                head.Add("<link rel=\"alternate\" hreflang=\"zh-CN\" href=\"" + H(urlIn("zh")) + "\">");
                head.Add("<link rel=\"alternate\" hreflang=\"x-default\" href=\"" + H(urlIn("en")) + "\">");
            }
            head.Add("<meta property=\"og:locale\" content=\"" + tr("en_US", "zh_CN") + "\">");
            head.Add("<meta property=\"og:type\" content=\"website\">");
            head.Add("<meta property=\"og:site_name\" content=\"" + H(site) + "\">");
            head.Add("<meta property=\"og:title\" content=\"" + H(title) + "\">");
            head.Add("<meta property=\"og:description\" content=\"" + H(desc) + "\">");
            if (image.Length > 0) head.Add("<meta property=\"og:image\" content=\"" + H(abs(image)) + "\">");
            head.Add("<meta name=\"twitter:card\" content=\"summary_large_image\">");
            head.Add("<script type=\"application/ld+json\">" + js.Serialize(new Dictionary<string, object>
            {
                { "@context", "https://schema.org" }, { "@type", "ProfessionalService" }, { "name", site }, { "url", baseUrl + "/" }, { "foundingDate", "2016-03-06" },
                { "telephone", S(settings, "phone") }, { "email", S(settings, "email") }, { "address", S(settings, "address") }, { "logo", abs(S(settings, "logo")) },
            }) + "</script>");
            // JavaScriptSerializer escapes < > & as \u003c etc., so this is safe inside <script>.
            head.Add("<script>window.__TMSG__=" + js.Serialize(PublicContent(raw)) + ";</script>");

            string html = Regex.Replace(tpl, "<title>.*?</title>", "", RegexOptions.Singleline);
            html = Regex.Replace(html, "<html lang=\"[^\"]*\"", "<html lang=\"" + tr("en", "zh-CN") + "\"");
            string baseTag = "<base href=\"" + H(basePath + "/") + "\"><script>window.__BASE__=" + js.Serialize(basePath + "/") + ";</script>";
            html = new Regex("<base href=\"[^\"]*\"\\s*/?>").Replace(html, baseTag, 1);
            html = html.Replace("</head>", "    " + string.Join("\n    ", head) + "\n  </head>");
            html = html.Replace("<div id=\"root\"></div>", "<div id=\"root\"><div class=\"ssr\">" + body + "</div></div>");

            res.StatusCode = status;
            res.ContentType = "text/html";
            res.Charset = "utf-8";
            res.AppendHeader("X-Content-Type-Options", "nosniff");
            res.AppendHeader("Referrer-Policy", "strict-origin-when-cross-origin");
            res.AppendHeader("X-Frame-Options", "SAMEORIGIN");
            res.Write(html);
        }

        // 301 from the old ASP.NET site's URLs (About.aspx?ClassID=4, ProDetail.aspx?ProID=129, ...) to the new pages.
        void LegacyRedirect(string path, Dictionary<string, object> content)
        {
            string to = null;
            string name = path.Substring(path.LastIndexOf('/') + 1).ToLowerInvariant();
            var m = Regex.Match(name, "^(about|product|prodetail|piclist|picdetail|newsdetail|default|default-2|index)[0-9a-f]{0,4}\\.(aspx|html?)$");
            if (path == "/m" || path.StartsWith("/m/")) to = "/";
            else if (m.Success)
            {
                switch (m.Groups[1].Value)
                {
                    case "about":
                    {
                        string cid = QueryCI("classid");
                        to = cid == "13" ? "/why-choose-us" : cid == "18" ? "/contact" : "/about";
                        break;
                    }
                    case "product": to = "/services"; break;
                    case "prodetail":
                    {
                        int id = ToInt(QueryCI("proid"));
                        to = "/services";
                        foreach (var s in AsList(content.ContainsKey("services") ? content["services"] : null).Select(AsDict))
                            if (ToInt(s["id"]) == id) to = "/services/" + S(s, "slug");
                        break;
                    }
                    case "piclist": to = "/team"; break;
                    case "picdetail":
                    case "newsdetail":
                    {
                        int id = ToInt(QueryCI("id"));
                        to = "/team";
                        foreach (var p in AsList(content.ContainsKey("team") ? content["team"] : null).Select(AsDict))
                        {
                            var legacy = AsList(p.ContainsKey("legacyIds") ? p["legacyIds"] : null).Select(ToInt);
                            if (ToInt(p["id"]) == id || legacy.Contains(id)) to = "/team/" + S(p, "slug");
                        }
                        break;
                    }
                    default: to = "/"; break;
                }
            }
            if (to != null && to != path)
            {
                res.StatusCode = 301;
                res.RedirectLocation = basePath + to;
                throw new Halt();
            }
        }

        // 301 from a service's previous slug(s) ("oldSlugs" in content) to its current slug, in both languages.
        void RenamedServiceRedirect(string path, Dictionary<string, object> content, string prefix)
        {
            if (!path.StartsWith("/services/")) return;
            string slug = path.Substring(10);
            foreach (var s in AsList(content.ContainsKey("services") ? content["services"] : null).Select(AsDict))
            {
                var old = AsList(s.ContainsKey("oldSlugs") ? s["oldSlugs"] : null).Select(o => Convert.ToString(o));
                if (old.Contains(slug) && S(s, "slug") != slug)
                {
                    res.StatusCode = 301;
                    res.RedirectLocation = basePath + prefix + "/services/" + S(s, "slug");
                    throw new Halt();
                }
            }
        }

        string QueryCI(string key)
        {
            foreach (string k in req.QueryString.AllKeys)
                if (k != null && string.Equals(k, key, StringComparison.OrdinalIgnoreCase)) return req.QueryString[k];
            return "";
        }
    }
}
