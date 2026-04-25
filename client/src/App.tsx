import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import { lazy, Suspense } from "react";
import AnalyticsScript from "./components/AnalyticsScript";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AppLayout from "./components/AppLayout";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const AlgorithmTraining = lazy(() => import("./pages/AlgorithmTraining"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Pomodoro = lazy(() => import("./pages/Pomodoro"));
const SleepHealth = lazy(() => import("./pages/SleepHealth"));
const CustomRecords = lazy(() => import("./pages/CustomRecords"));
const ProjectsHub = lazy(() => import("./pages/ProjectsHub"));
const SearchCenter = lazy(() => import("./pages/SearchCenter"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const OperationsHealth = lazy(() => import("./pages/OperationsHealth"));
const ReviewTrends = lazy(() => import("./pages/ReviewTrends"));
const DataSafety = lazy(() => import("./pages/DataSafety"));
const FileManager = lazy(() => import("./pages/FileManager"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Login = lazy(() => import("./pages/Login"));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageFallback() {
  return (
    <div className="px-6 py-10 text-sm text-muted-foreground">
      页面加载中...
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Switch>
        <Route path="/">{() => <Dashboard />}</Route>
        <Route path="/algorithm">{() => <AlgorithmTraining />}</Route>
        <Route path="/schedule">{() => <Schedule />}</Route>
        <Route path="/pomodoro">{() => <Pomodoro />}</Route>
        <Route path="/sleep">{() => <SleepHealth />}</Route>
        <Route path="/records">{() => <CustomRecords />}</Route>
        <Route path="/projects">{() => <ProjectsHub />}</Route>
        <Route path="/search">{() => <SearchCenter />}</Route>
        <Route path="/ai">{() => <AIAssistant />}</Route>
        <Route path="/operations">{() => <OperationsHealth />}</Route>
        <Route path="/review">{() => <ReviewTrends />}</Route>
        <Route path="/data">{() => <DataSafety />}</Route>
        <Route path="/files">{() => <FileManager />}</Route>
        <Route path="/notifications">{() => <Notifications />}</Route>
        <Route path="/login">{() => <Login />}</Route>
        <Route path="/404">{() => <NotFound />}</Route>
        <Route>{() => <NotFound />}</Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <AnalyticsScript />
          <Toaster richColors position="top-right" />
          <AppLayout>
            <Router />
          </AppLayout>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
