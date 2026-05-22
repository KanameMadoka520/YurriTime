/**
 * Algorithm Training Page
 * Features: Contest recording, problem tracking, rating chart, difficulty stats, radar chart
 * Design: Spatial Interface, indigo accent
 */
import { lazy, Suspense, useState } from "react";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import {
  parseAlgorithmTrainingRoute,
  type AlgorithmTrainingTab,
} from "@/lib/algorithmRoute";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DeferredSection from "@/components/DeferredSection";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Trophy,
  Code2,
  Target,
  BookOpen,
  Pencil,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { useSearch } from "wouter";

const AlgorithmOverviewCharts = lazy(
  () => import("@/components/charts/AlgorithmOverviewCharts")
);

type ContestPlatform = "codeforces" | "atcoder" | "leetcode";
type ProblemStatus = "AC" | "WA" | "TLE" | "RE" | "MLE";

const ALGO_IMG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663471996312/JCBf89xh76HxXgHG5NFhiz/algorithm-card-T5ycwQWXPR8YuznYcHsdHW.webp";

const TAGS = ["DP", "图论", "贪心", "数据结构", "数学", "字符串", "搜索", "二分", "模拟", "构造"];

function createDefaultContestForm() {
  return {
    date: new Date().toISOString().split("T")[0],
    platform: "codeforces" as ContestPlatform,
    type: "Div.2",
    solved: 3,
    ratingBefore: 0,
    ratingAfter: 0,
    notes: "",
  };
}

function createDefaultProblemForm() {
  return {
    date: new Date().toISOString().split("T")[0],
    title: "",
    link: "",
    difficulty: 1200,
    tags: [] as string[],
    status: "AC" as ProblemStatus,
    notes: "",
  };
}

export default function AlgorithmTraining() {
  const routeSearch = useSearch();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const contests = trpc.contest.list.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  }).data ?? [];
  const problems = trpc.problem.list.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  }).data ?? [];
  const dailyGoals = trpc.dailyGoal.list.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  }).data ?? [];

  const addContestMutation = trpc.contest.add.useMutation({
    onSuccess: async () => {
      await utils.contest.list.invalidate();
    },
  });
  const updateContestMutation = trpc.contest.update.useMutation({
    onSuccess: async () => {
      await utils.contest.list.invalidate();
    },
  });
  const deleteContestMutation = trpc.contest.delete.useMutation({
    onSuccess: async () => {
      await utils.contest.list.invalidate();
    },
  });
  const addProblemMutation = trpc.problem.add.useMutation({
    onSuccess: async () => {
      await utils.problem.list.invalidate();
    },
  });
  const updateProblemMutation = trpc.problem.update.useMutation({
    onSuccess: async () => {
      await utils.problem.list.invalidate();
    },
  });
  const deleteProblemMutation = trpc.problem.delete.useMutation({
    onSuccess: async () => {
      await utils.problem.list.invalidate();
    },
  });
  const incrementDailyGoalMutation = trpc.dailyGoal.increment.useMutation({
    onSuccess: async () => {
      await utils.dailyGoal.list.invalidate();
    },
  });

  const [contestDialogOpen, setContestDialogOpen] = useState(false);
  const [problemDialogOpen, setProblemDialogOpen] = useState(false);
  const [editingContestId, setEditingContestId] = useState<number | null>(null);
  const [editingProblemId, setEditingProblemId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<AlgorithmTrainingTab>("overview");
  const [highlightContestId, setHighlightContestId] = useState<number | null>(
    null
  );
  const [highlightProblemId, setHighlightProblemId] = useState<number | null>(
    null
  );

  // Contest form state
  const [contestForm, setContestForm] = useState(createDefaultContestForm);

  // Problem form state
  const [problemForm, setProblemForm] = useState(createDefaultProblemForm);

  const openCreateContest = () => {
    setEditingContestId(null);
    setContestForm(createDefaultContestForm());
    setContestDialogOpen(true);
  };

  const openEditContest = (contest: (typeof contests)[number]) => {
    setEditingContestId(contest.id);
    setContestForm({
      date: contest.date,
      platform: contest.platform as ContestPlatform,
      type: contest.type,
      solved: contest.solved,
      ratingBefore: contest.ratingBefore,
      ratingAfter: contest.ratingAfter,
      notes: contest.notes,
    });
    setContestDialogOpen(true);
  };

  const openCreateProblem = () => {
    setEditingProblemId(null);
    setProblemForm(createDefaultProblemForm());
    setProblemDialogOpen(true);
  };

  const openEditProblem = (problem: (typeof problems)[number]) => {
    setEditingProblemId(problem.id);
    setProblemForm({
      date: problem.date,
      title: problem.title,
      link: problem.link,
      difficulty: problem.difficulty,
      tags: problem.tags,
      status: problem.status as ProblemStatus,
      notes: problem.notes,
    });
    setProblemDialogOpen(true);
  };

  const revealCreatedContest = (
    contestId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof contestId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedTab = activeTab !== "contests";
    setActiveTab("contests");
    setHighlightContestId(contestId);
    toast.success(
      switchedTab
        ? `${successMessage}，已切换到比赛列表并定位到新记录`
        : `${successMessage}，已定位到新记录`
    );
  };

  const revealUpdatedContest = (
    contestId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof contestId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedTab = activeTab !== "contests";
    setActiveTab("contests");
    setHighlightContestId(contestId);
    toast.success(
      switchedTab
        ? `${successMessage}，已切换到比赛列表并定位到记录`
        : `${successMessage}，已定位到记录`
    );
  };

  const revealCreatedProblem = (
    problemId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof problemId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedTab = activeTab !== "problems";
    setActiveTab("problems");
    setHighlightProblemId(problemId);
    toast.success(
      switchedTab
        ? `${successMessage}，已切换到刷题列表并定位到新记录`
        : `${successMessage}，已定位到新记录`
    );
  };

  const revealUpdatedProblem = (
    problemId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof problemId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedTab = activeTab !== "problems";
    setActiveTab("problems");
    setHighlightProblemId(problemId);
    toast.success(
      switchedTab
        ? `${successMessage}，已切换到刷题列表并定位到记录`
        : `${successMessage}，已定位到记录`
    );
  };

  const handleSubmitContest = async () => {
    const change = contestForm.ratingAfter - contestForm.ratingBefore;
    const payload = {
      ...contestForm,
      ratingChange: change,
    };

    if (editingContestId == null) {
      const createdContest = await addContestMutation.mutateAsync(payload);
      revealCreatedContest(createdContest?.id, "比赛记录已添加");
    } else {
      await updateContestMutation.mutateAsync({
        id: editingContestId,
        ...payload,
      });
      revealUpdatedContest(editingContestId, "比赛记录已更新");
    }

    setContestDialogOpen(false);
    setEditingContestId(null);
    setContestForm(createDefaultContestForm());
  };

  const handleSubmitProblem = async () => {
    if (!problemForm.title) {
      toast.error("请输入题目名称");
      return;
    }

    if (editingProblemId == null) {
      const createdProblem = await addProblemMutation.mutateAsync(problemForm);
      revealCreatedProblem(createdProblem?.id, "刷题记录已添加");
    } else {
      await updateProblemMutation.mutateAsync({
        id: editingProblemId,
        ...problemForm,
      });
      revealUpdatedProblem(editingProblemId, "刷题记录已更新");
    }

    setProblemDialogOpen(false);
    setEditingProblemId(null);
    setProblemForm(createDefaultProblemForm());
  };

  const handleDeleteContest = async (id: number) => {
    await deleteContestMutation.mutateAsync({ id });
    toast.success("已删除");
  };

  const handleDeleteProblem = async (id: number) => {
    await deleteProblemMutation.mutateAsync({ id });
    toast.success("已删除");
  };

  const handleIncrementDailyGoal = async (date: string) => {
    await incrementDailyGoalMutation.mutateAsync({ date });
  };

  // Rating chart data
  const ratingData = [...contests]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => ({
      date: c.date.slice(5),
      rating: c.ratingAfter,
      change: c.ratingChange,
    }));

  // Difficulty distribution
  const diffBuckets: Record<string, number> = {};
  problems.forEach((p) => {
    const b = String(p.difficulty);
    diffBuckets[b] = (diffBuckets[b] || 0) + 1;
  });
  const diffData = Object.entries(diffBuckets)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([d, c]) => ({ difficulty: d, count: c }));

  // Tag radar data
  const tagCounts: Record<string, number> = {};
  const tagAC: Record<string, number> = {};
  problems.forEach((p) => {
    p.tags.forEach((t) => {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
      if (p.status === "AC") tagAC[t] = (tagAC[t] || 0) + 1;
    });
  });
  const radarData = TAGS.filter((t) => tagCounts[t]).map((t) => ({
    tag: t,
    mastery: Math.round(((tagAC[t] || 0) / (tagCounts[t] || 1)) * 100),
    count: tagCounts[t] || 0,
  }));

  // Today's goal
  const todayStr = new Date().toISOString().split("T")[0];
  const todayGoal = dailyGoals.find((g) => g.date === todayStr);
  const highlightedContestExists =
    highlightContestId != null &&
    contests.some(contest => contest.id === highlightContestId);
  const highlightedProblemExists =
    highlightProblemId != null &&
    problems.some(problem => problem.id === highlightProblemId);

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: () => {
      const routeIntent = parseAlgorithmTrainingRoute(routeSearch);
      let consumed = false;
      const nextTab =
        routeIntent.problemId != null
          ? "problems"
          : routeIntent.contestId != null
            ? "contests"
            : routeIntent.tab;

      if (nextTab) {
        setActiveTab(nextTab);
        consumed = true;
      }

      if (routeIntent.contestId != null) {
        setHighlightContestId(routeIntent.contestId);
        consumed = true;
      }

      if (routeIntent.problemId != null) {
        setHighlightProblemId(routeIntent.problemId);
        consumed = true;
      }

      return consumed ? "/algorithm" : null;
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightContestId,
    targetExists: highlightedContestExists,
    onScroll: contestId => {
      scrollToTarget(`algorithm-contest-${contestId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: contestId => {
      setHighlightContestId(current => (current === contestId ? null : current));
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightProblemId,
    targetExists: highlightedProblemExists,
    onScroll: problemId => {
      scrollToTarget(`algorithm-problem-${problemId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: problemId => {
      setHighlightProblemId(current => (current === problemId ? null : current));
    },
  });

  return (
    <div className="pb-24 lg:pb-8">
      {/* Header with image */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={ALGO_IMG} alt="" className="w-full h-full object-cover opacity-15 dark:opacity-10" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-3">
                <Code2 className="text-indigo-500" size={28} />
                算法竞赛训练
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                记录比赛、追踪刷题进度、分析薄弱环节
              </p>
            </div>
            <div className="flex gap-2">
              <Dialog
                open={contestDialogOpen}
                onOpenChange={(open) => {
                  setContestDialogOpen(open);
                  if (!open) {
                    setEditingContestId(null);
                    setContestForm(createDefaultContestForm());
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={openCreateContest}
                  >
                    <Plus size={14} /> 比赛
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>
                      {editingContestId == null ? "添加比赛记录" : "编辑比赛记录"}
                    </DialogTitle>
                    <DialogDescription>
                      记录比赛平台、分组、解题数和 Rating 变化，方便回看竞赛节奏与波动。
                    </DialogDescription>
                  </DialogHeader>
                  <form
                    className="space-y-4 pt-2"
                    data-testid="algorithm-contest-form"
                    onSubmit={event => {
                      event.preventDefault();
                      void handleSubmitContest();
                    }}
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="algorithm-contest-date-input">日期</Label>
                        <Input
                          id="algorithm-contest-date-input"
                          type="date"
                          value={contestForm.date}
                          onChange={(e) => setContestForm({ ...contestForm, date: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="algorithm-contest-platform-select">平台</Label>
                        <Select
                          value={contestForm.platform}
                          onValueChange={(v) => setContestForm({ ...contestForm, platform: v as ContestPlatform })}
                        >
                          <SelectTrigger id="algorithm-contest-platform-select"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="codeforces">Codeforces</SelectItem>
                            <SelectItem value="atcoder">AtCoder</SelectItem>
                            <SelectItem value="leetcode">LeetCode</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="algorithm-contest-type-select">类型</Label>
                        <Select
                          value={contestForm.type}
                          onValueChange={(v) => setContestForm({ ...contestForm, type: v })}
                        >
                          <SelectTrigger id="algorithm-contest-type-select"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Div.1">Div.1</SelectItem>
                            <SelectItem value="Div.2">Div.2</SelectItem>
                            <SelectItem value="Div.3">Div.3</SelectItem>
                            <SelectItem value="Edu">Educational</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="algorithm-contest-solved-input">解题数</Label>
                        <Input
                          id="algorithm-contest-solved-input"
                          type="number"
                          min={0}
                          value={contestForm.solved}
                          onChange={(e) => setContestForm({ ...contestForm, solved: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="algorithm-contest-rating-before-input">赛前 Rating</Label>
                        <Input
                          id="algorithm-contest-rating-before-input"
                          type="number"
                          value={contestForm.ratingBefore}
                          onChange={(e) => setContestForm({ ...contestForm, ratingBefore: Number(e.target.value) })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="algorithm-contest-rating-after-input">赛后 Rating</Label>
                        <Input
                          id="algorithm-contest-rating-after-input"
                          type="number"
                          value={contestForm.ratingAfter}
                          onChange={(e) => setContestForm({ ...contestForm, ratingAfter: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="algorithm-contest-notes-input">备注</Label>
                      <Input
                        id="algorithm-contest-notes-input"
                        value={contestForm.notes}
                        onChange={(e) => setContestForm({ ...contestForm, notes: e.target.value })}
                        placeholder="比赛心得..."
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      {editingContestId == null ? "添加记录" : "保存修改"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>

              <Dialog
                open={problemDialogOpen}
                onOpenChange={(open) => {
                  setProblemDialogOpen(open);
                  if (!open) {
                    setEditingProblemId(null);
                    setProblemForm(createDefaultProblemForm());
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5" onClick={openCreateProblem}>
                    <Plus size={14} /> 刷题
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>
                      {editingProblemId == null ? "添加刷题记录" : "编辑刷题记录"}
                    </DialogTitle>
                    <DialogDescription>
                      记录题目难度、状态、知识点和备注，后续更容易回顾薄弱点和练习节奏。
                    </DialogDescription>
                  </DialogHeader>
                  <form
                    className="space-y-4 pt-2"
                    data-testid="algorithm-problem-form"
                    onSubmit={event => {
                      event.preventDefault();
                      void handleSubmitProblem();
                    }}
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="algorithm-problem-date-input">日期</Label>
                        <Input
                          id="algorithm-problem-date-input"
                          type="date"
                          value={problemForm.date}
                          onChange={(e) => setProblemForm({ ...problemForm, date: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="algorithm-problem-difficulty-select">难度</Label>
                        <Select
                          value={String(problemForm.difficulty)}
                          onValueChange={(v) => setProblemForm({ ...problemForm, difficulty: Number(v) })}
                        >
                          <SelectTrigger id="algorithm-problem-difficulty-select"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {[800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400].map((d) => (
                              <SelectItem key={d} value={String(d)}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="algorithm-problem-title-input">题目名称</Label>
                      <Input
                        id="algorithm-problem-title-input"
                        value={problemForm.title}
                        onChange={(e) => setProblemForm({ ...problemForm, title: e.target.value })}
                        placeholder="如: Two Sum"
                      />
                    </div>
                    <div>
                      <Label htmlFor="algorithm-problem-link-input">题目链接</Label>
                      <Input
                        id="algorithm-problem-link-input"
                        value={problemForm.link}
                        onChange={(e) => setProblemForm({ ...problemForm, link: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <Label htmlFor="algorithm-problem-status-select">状态</Label>
                      <Select
                        value={problemForm.status}
                        onValueChange={(v) => setProblemForm({ ...problemForm, status: v as ProblemStatus })}
                      >
                        <SelectTrigger id="algorithm-problem-status-select"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AC">AC (通过)</SelectItem>
                          <SelectItem value="WA">WA (答案错误)</SelectItem>
                          <SelectItem value="TLE">TLE (超时)</SelectItem>
                          <SelectItem value="RE">RE (运行错误)</SelectItem>
                          <SelectItem value="MLE">MLE (超内存)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label id="algorithm-problem-tags-label">知识点标签</Label>
                      <div
                        className="flex flex-wrap gap-2 mt-1.5"
                        role="group"
                        aria-labelledby="algorithm-problem-tags-label"
                      >
                        {TAGS.map((tag) => (
                          <label
                            key={tag}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                              problemForm.tags.includes(tag)
                                ? "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300"
                                : "bg-muted/50 border-border text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            <Checkbox
                              checked={problemForm.tags.includes(tag)}
                              onCheckedChange={(checked) => {
                                setProblemForm({
                                  ...problemForm,
                                  tags: checked
                                    ? [...problemForm.tags, tag]
                                    : problemForm.tags.filter((t) => t !== tag),
                                });
                              }}
                              className="h-3 w-3"
                            />
                            {tag}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="algorithm-problem-notes-input">备注</Label>
                      <Input
                        id="algorithm-problem-notes-input"
                        value={problemForm.notes}
                        onChange={(e) => setProblemForm({ ...problemForm, notes: e.target.value })}
                        placeholder="错误原因、题解笔记..."
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      {editingProblemId == null ? "添加记录" : "保存修改"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as AlgorithmTrainingTab)}
          className="w-full"
        >
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="overview" className="gap-1.5">
              <TrendingUp size={14} /> 概览
            </TabsTrigger>
            <TabsTrigger value="contests" className="gap-1.5">
              <Trophy size={14} /> 比赛
            </TabsTrigger>
            <TabsTrigger value="problems" className="gap-1.5">
              <BookOpen size={14} /> 刷题
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            {/* Today's Goal Card */}
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Target size={18} className="text-amber-500" />
                  今日刷题目标
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-muted-foreground">完成进度</span>
                      <span className="font-mono font-medium">
                        {todayGoal?.completedProblems ?? 0} / {todayGoal?.targetProblems ?? 3}
                      </span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full"
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.min(
                            ((todayGoal?.completedProblems ?? 0) / (todayGoal?.targetProblems ?? 3)) * 100,
                            100
                          )}%`,
                        }}
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleIncrementDailyGoal(todayStr)}
                  >
                    +1 完成
                  </Button>
                </div>
              </CardContent>
            </Card>

            <DeferredSection
              fallback={
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {["rating", "difficulty"].map((item) => (
                      <Card key={item} className="glass-card border-0">
                        <CardContent className="h-[308px] flex items-center justify-center text-sm text-muted-foreground">
                          图表加载中...
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                  {radarData.length > 2 ? (
                    <Card className="glass-card border-0">
                      <CardContent className="h-[348px] flex items-center justify-center text-sm text-muted-foreground">
                        图表加载中...
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {["rating", "difficulty"].map((item) => (
                        <Card key={item} className="glass-card border-0">
                          <CardContent className="h-[308px] flex items-center justify-center text-sm text-muted-foreground">
                            图表加载中...
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                    {radarData.length > 2 ? (
                      <Card className="glass-card border-0">
                        <CardContent className="h-[348px] flex items-center justify-center text-sm text-muted-foreground">
                          图表加载中...
                        </CardContent>
                      </Card>
                    ) : null}
                  </div>
                }
              >
                <AlgorithmOverviewCharts
                  ratingData={ratingData}
                  diffData={diffData}
                  radarData={radarData}
                />
              </Suspense>
            </DeferredSection>
          </TabsContent>

          <TabsContent value="contests" className="mt-4">
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">比赛记录</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[...contests]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((c) => (
                      <div
                        key={c.id}
                        id={`algorithm-contest-${c.id}`}
                        ref={registerScrollTarget(`algorithm-contest-${c.id}`)}
                        data-testid={`algorithm-contest-${c.id}`}
                        data-highlighted={
                          highlightContestId === c.id ? "true" : "false"
                        }
                        className={`flex items-center justify-between rounded-lg p-3 transition-colors ${
                          highlightContestId === c.id
                            ? "bg-indigo-50 ring-2 ring-indigo-300 dark:bg-indigo-950/30 dark:ring-indigo-700"
                            : "bg-muted/30 hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center">
                            <Trophy size={16} className="text-indigo-500" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {c.platform === "codeforces" ? "CF" : c.platform} {c.type} · 解出 {c.solved} 题
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {c.date} {c.notes && `· ${c.notes}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-sm font-mono font-medium">{c.ratingAfter}</p>
                            <p
                              className={`text-xs font-mono ${
                                c.ratingChange >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                              }`}
                            >
                              {c.ratingChange >= 0 ? "+" : ""}{c.ratingChange}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => openEditContest(c)}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDeleteContest(c.id)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  {contests.length === 0 && (
                    <p className="text-center text-muted-foreground py-8 text-sm">
                      暂无比赛记录，点击右上角添加
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="problems" className="mt-4">
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">刷题记录</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[...problems]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((p) => (
                      <div
                        key={p.id}
                        id={`algorithm-problem-${p.id}`}
                        ref={registerScrollTarget(`algorithm-problem-${p.id}`)}
                        data-testid={`algorithm-problem-${p.id}`}
                        data-highlighted={
                          highlightProblemId === p.id ? "true" : "false"
                        }
                        className={`flex items-center justify-between rounded-lg p-3 transition-colors ${
                          highlightProblemId === p.id
                            ? "bg-indigo-50 ring-2 ring-indigo-300 dark:bg-indigo-950/30 dark:ring-indigo-700"
                            : "bg-muted/30 hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-mono font-bold ${
                              p.status === "AC"
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400"
                                : "bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400"
                            }`}
                          >
                            {p.status}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{p.title}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-muted-foreground">{p.date}</span>
                              <span className="text-xs font-mono text-indigo-500">
                                {p.difficulty}
                              </span>
                              {p.tags.map((t) => (
                                <span
                                  key={t}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => openEditProblem(p)}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDeleteProblem(p.id)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  {problems.length === 0 && (
                    <p className="text-center text-muted-foreground py-8 text-sm">
                      暂无刷题记录，点击右上角添加
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
