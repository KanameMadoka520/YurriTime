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
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-500" />
                  本地账户登录
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6 space-y-4">
                <div className="space-y-2">
                  <Label>用户名</Label>
                  <Input
                    value={loginForm.username}
                    onChange={(event) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        username: event.target.value,
                      }))
                    }
                    placeholder="如：alice"
                  />
                </div>
                <div className="space-y-2">
                  <Label>密码</Label>
                  <Input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                    placeholder="输入密码"
                  />
                </div>
                <Button
                  className="w-full"
                  onClick={() => void handleLocalLogin()}
                  disabled={localLoginMutation.isPending}
                >
                  {localLoginMutation.isPending ? "登录中..." : "登录"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  本地账户信息与业务数据一起保存在服务器本机。
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <UserPlus size={18} className="text-indigo-500" />
                  创建新账户
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-6 space-y-4">
                <div className="space-y-2">
                  <Label>用户名</Label>
                  <Input
                    value={registerForm.username}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        username: event.target.value,
                      }))
                    }
                    placeholder="3-32 位，小写字母/数字/_/-"
                  />
                </div>
                <div className="space-y-2">
                  <Label>显示名称</Label>
                  <Input
                    value={registerForm.name}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }))
                    }
                    placeholder="可选，例如 Alice"
                  />
                </div>
                <div className="space-y-2">
                  <Label>密码</Label>
                  <Input
                    type="password"
                    value={registerForm.password}
                    onChange={(event) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                    placeholder="至少 6 位"
                  />
                </div>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => void handleLocalRegister()}
                  disabled={localRegisterMutation.isPending}
                >
                  {localRegisterMutation.isPending ? "创建中..." : "创建并登录"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  第一个创建的本地账户会自动成为管理员。
                </p>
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
          <Card className="glass-card border-0 max-w-xl">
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
        )}
      </div>
    </div>
  );
}
