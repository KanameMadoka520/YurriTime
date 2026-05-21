/**
 * Login Page
 * - Local server mode: local multi-user account registration / login
 * - Database/OAuth mode: OAuth or dev login
 */
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  LOCAL_SAFETY_BASELINE_LABEL,
  LOCAL_SAFETY_BASELINE_FIRST_STEP_DESCRIPTION,
  LOCAL_SAFETY_BASELINE_FIRST_STEP_LABEL,
} from "@/lib/localSafetyBaseline";
import { trpc } from "@/lib/trpc";
import { motion } from "framer-motion";
import { KeyRound, ShieldCheck, Terminal, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function Login() {
  const { user, loading } = useAuth();
  const utils = trpc.useUtils();
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL as string | undefined;
  const appId = import.meta.env.VITE_APP_ID as string | undefined;
  const oauthReady = Boolean(oauthPortalUrl && appId);
  const isDev = import.meta.env.DEV;
  const authModeQuery = trpc.auth.mode.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const localMode = authModeQuery.data?.localServerMode ?? false;
  const localUsersQuery = trpc.auth.localUsers.useQuery(undefined, {
    enabled: localMode,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const localAccountCount = localUsersQuery.data?.length ?? 0;
  const localFirstRun = localMode && !localUsersQuery.isLoading && localAccountCount === 0;

  const [loginForm, setLoginForm] = useState({
    username: "",
    password: "",
  });
  const [registerForm, setRegisterForm] = useState({
    username: "",
    name: "",
    password: "",
  });

  const localLoginMutation = trpc.auth.localLogin.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.auth.me.invalidate(),
        utils.auth.localUsers.invalidate(),
      ]);
      window.location.href = "/";
    },
    onError: (error) => toast.error(error.message),
  });
  const localRegisterMutation = trpc.auth.localRegister.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.auth.me.invalidate(),
        utils.auth.localUsers.invalidate(),
      ]);
      window.location.href = "/";
    },
    onError: (error) => toast.error(error.message),
  });

  useEffect(() => {
    if (loading) return;
    if (!user) return;
    window.location.href = "/";
  }, [loading, user]);

  const handleLocalLogin = async () => {
    if (!loginForm.username.trim() || !loginForm.password) {
      toast.error("请输入用户名和密码");
      return;
    }

    await localLoginMutation.mutateAsync({
      username: loginForm.username.trim(),
      password: loginForm.password,
    });
  };

  const handleLocalRegister = async () => {
    if (!registerForm.username.trim() || !registerForm.password) {
      toast.error("请输入用户名和密码");
      return;
    }

    await localRegisterMutation.mutateAsync({
      username: registerForm.username.trim(),
      name: registerForm.name.trim() || undefined,
      password: registerForm.password,
    });
  };

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-10 pb-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
              <KeyRound className="text-indigo-500" size={22} />
              登录
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
              {localMode
                ? "当前为本地 server 多用户模式。创建账户后，每个用户的数据都会通过本地服务隔离存储。"
                : "服务端模式下可使用 OAuth 或开发者登录。"}
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8">
        {localMode ? (
          <div className="grid gap-4 lg:grid-cols-2 max-w-5xl">
            <Card
              className="glass-card border-0 lg:col-span-2 border-amber-300/60 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20"
              data-testid="local-mode-guidance"
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck size={18} className="text-amber-600" />
                  {localFirstRun ? "首次使用建议" : "登录后建议"}
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-5 space-y-2 text-sm leading-relaxed text-amber-950 dark:text-amber-100">
                {localFirstRun ? (
                  <>
                    <p>
                      当前机器上还没有本地账户。创建第一个本地账户后，它会自动成为管理员，并获得完整本地快照管理能力。
                    </p>
                    <p className="text-xs text-amber-900/80 dark:text-amber-100/80">
                      建议顺序：先创建第一个账户并登录，然后
                      {LOCAL_SAFETY_BASELINE_FIRST_STEP_LABEL}：
                      {LOCAL_SAFETY_BASELINE_FIRST_STEP_DESCRIPTION}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      当前已经存在 {localAccountCount} 个本地账户。登录后如果你是管理员，建议先前往“数据安全”检查本地路径与快照状态。
                    </p>
                    <p className="text-xs text-amber-900/80 dark:text-amber-100/80">
                      本地模式下，结构化数据、附件和快照都依赖服务器本机文件；建议继续维护好当前
                      {LOCAL_SAFETY_BASELINE_LABEL}
                      ，再进行导入、恢复或长期积累记录。
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-500" />
                  本地账户登录
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6">
                <form
                  className="space-y-4"
                  data-testid="local-login-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleLocalLogin();
                  }}
                >
                <div className="space-y-2">
                  <Label htmlFor="local-login-username">用户名</Label>
                  <Input
                    id="local-login-username"
                    value={loginForm.username}
                    onChange={(event) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        username: event.target.value,
                      }))
                    }
                    placeholder="如：alice"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="local-login-password">密码</Label>
                  <Input
                    id="local-login-password"
                    type="password"
                    value={loginForm.password}
                    onChange={(event) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                    placeholder="输入密码"
                    autoComplete="current-password"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={localLoginMutation.isPending}
                >
                  {localLoginMutation.isPending ? "登录中..." : "登录"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  本地账户信息与业务数据一起保存在服务器本机。
                </p>
                </form>
              </CardContent>
            </Card>

            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <UserPlus size={18} className="text-indigo-500" />
                  创建新账户
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6">
                <form
                  className="space-y-4"
                  data-testid="local-register-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleLocalRegister();
                  }}
                >
                <div className="space-y-2">
                  <Label htmlFor="local-register-username">用户名</Label>
                  <Input
                    id="local-register-username"
                    value={registerForm.username}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        username: event.target.value,
                      }))
                    }
                    placeholder="3-32 位，小写字母/数字/_/-"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="local-register-name">显示名称</Label>
                  <Input
                    id="local-register-name"
                    value={registerForm.name}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }))
                    }
                    placeholder="可选，例如 Alice"
                    autoComplete="name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="local-register-password">密码</Label>
                  <Input
                    id="local-register-password"
                    type="password"
                    value={registerForm.password}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                    placeholder="至少 6 位"
                    autoComplete="new-password"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  variant="outline"
                  disabled={localRegisterMutation.isPending}
                >
                  {localRegisterMutation.isPending ? "创建中..." : "创建并登录"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  第一个创建的本地账户会自动成为管理员。
                </p>
                </form>
              </CardContent>
            </Card>

            <Card className="glass-card border-0 lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Users size={18} className="text-violet-500" />
                  已有本地账户
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6">
                <div className="flex flex-wrap gap-2">
                  {(localUsersQuery.data ?? []).map((account) => (
                    <div
                      key={account.username}
                      className="rounded-lg bg-muted/40 px-3 py-2 text-sm"
                    >
                      <div className="font-medium">{account.name}</div>
                      <div className="text-xs text-muted-foreground">
                        @{account.username}
                      </div>
                    </div>
                  ))}
                  {localUsersQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">加载账户中...</p>
                  ) : null}
                  {!localUsersQuery.isLoading &&
                  (localUsersQuery.data?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      还没有本地账户，先创建第一个用户即可。
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid gap-4 max-w-xl">
            <Card
              className="glass-card border-0 border-sky-300/60 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/20"
              data-testid="server-mode-guidance"
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck size={18} className="text-sky-600" />
                  服务端模式说明
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-5 space-y-2 text-sm leading-relaxed text-sky-950 dark:text-sky-100">
                <p>
                  当前不是本地多用户模式，而是服务端登录模式。通常应优先通过 OAuth 登录；如果按钮不可用，说明前端 OAuth 入口还没有配置完成。
                </p>
                <p className="text-xs text-sky-900/80 dark:text-sky-100/80">
                  开发环境下也可以使用“本地开发登录”快速进入，但它依赖 `DATABASE_URL` 与 `JWT_SECRET`，不适合作为正式登录方式。
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-500" />
                  选择登录方式
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6 space-y-4">
                <div className="space-y-2">
                  <Button
                    className="w-full gap-2"
                    disabled={!oauthReady}
                    onClick={() => {
                      if (!oauthReady) return;
                      window.location.href = getLoginUrl();
                    }}
                  >
                    <ShieldCheck size={16} />
                    OAuth 登录
                  </Button>
                  {!oauthReady ? (
                    <p className="text-xs text-muted-foreground">
                      未检测到 `VITE_OAUTH_PORTAL_URL` / `VITE_APP_ID`，OAuth 登录按钮已禁用。
                    </p>
                  ) : null}
                </div>

                {isDev ? (
                  <div className="space-y-2">
                    <Button
                      variant="outline"
                      className="w-full gap-2"
                      onClick={() => {
                        const url = new URL("/api/dev/login", window.location.origin);
                        url.searchParams.set("openId", "local-dev");
                        url.searchParams.set("name", "Local Dev");
                        url.searchParams.set("redirect", "/");
                        window.location.href = url.toString();
                      }}
                    >
                      <Terminal size={16} />
                      本地开发登录
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      需要已配置 `DATABASE_URL` 与 `JWT_SECRET`。
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    本地开发登录仅在开发环境可用（`import.meta.env.DEV === true`）。
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
