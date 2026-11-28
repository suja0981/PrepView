import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ClipboardList, ChevronLeft, ChevronRight, Filter,
  CheckCircle2, Clock, Circle, ArrowRight, Mic, Type, Search, Trash2,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, getApiErrorMessage } from "@/api/axios";
import { deleteInterview } from "@/api/interview.api";
import { MAX_QUESTIONS, type Interview } from "@/types/interview";

const STATUSES = ["", "pending", "in_progress", "completed"];
const TYPES = ["", "technical", "behavioral", "system_design", "mixed"];
const DIFFICULTIES = ["", "easy", "medium", "hard"];

function statusIcon(status: string) {
  if (status === "completed") return <CheckCircle2 size={13} className="text-success" />;
  if (status === "in_progress") return <Clock size={13} className="text-warning" />;
  return <Circle size={13} className="text-muted-foreground/40" />;
}

function statusLabel(status: string) {
  if (status === "completed") return "Completed";
  if (status === "in_progress") return "In Progress";
  return "Pending";
}

function difficultyColor(d: string) {
  if (d === "hard") return "text-destructive";
  if (d === "medium") return "text-warning";
  return "text-success";
}

function typeLabel(t: string) {
  return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function InterviewHistory() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const params = new URLSearchParams({ page: String(page), limit: "10" });
  if (status) params.set("status", status);
  if (type) params.set("type", type);
  if (difficulty) params.set("difficulty", difficulty);
  if (debouncedQuery) params.set("q", debouncedQuery);

  const { data, isLoading } = useQuery<{ interviews: Interview[]; totalPages: number }>({
    queryKey: ["interviews-history", page, status, type, difficulty, debouncedQuery],
    queryFn: async () => {
      const res = await api.get(`/interviews/history?${params.toString()}`);
      return res.data?.data;
    },
    placeholderData: (prev) => prev,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteInterview,
    onSuccess: () => {
      setConfirmDeleteId(null);
      toast.success("Interview deleted");
      queryClient.invalidateQueries({ queryKey: ["interviews-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, "Failed to delete interview"));
    },
  });

  const interviews = data?.interviews ?? [];
  const totalPages = data?.totalPages ?? 1;
  const hasFilters = Boolean(status || type || difficulty || debouncedQuery);

  const resetFilters = () => {
    setStatus("");
    setType("");
    setDifficulty("");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-5">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight">Interview History</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">All your practice sessions.</p>
        </div>
        <Link
          to="/interview/create"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[13px] font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          New Interview
        </Link>
      </motion.div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search role, company, stack…"
            aria-label="Search interviews"
            className="h-8 pl-8 text-[12px] bg-card"
          />
        </div>
        <Filter size={13} className="text-muted-foreground ml-1" />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="h-8 rounded-lg border border-border bg-card px-2 text-[12px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s ? statusLabel(s) : "All Status"}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by type"
          className="h-8 rounded-lg border border-border bg-card px-2 text-[12px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t ? typeLabel(t) : "All Types"}
            </option>
          ))}
        </select>
        <select
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by difficulty"
          className="h-8 rounded-lg border border-border bg-card px-2 text-[12px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d ? d.charAt(0).toUpperCase() + d.slice(1) : "All Difficulty"}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button onClick={resetFilters} className="text-[12px] text-muted-foreground hover:text-foreground transition-colors">
            Clear filters
          </button>
        )}
      </div>

      <div className="space-y-2">
        {isLoading ? (
          [...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
        ) : interviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <ClipboardList size={28} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm font-medium text-foreground">No interviews found</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {hasFilters ? "Try clearing your filters." : "Start your first practice session."}
            </p>
          </div>
        ) : (
          interviews.map((interview) => (
            <motion.div
              key={interview._id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:bg-secondary/30 transition-colors"
            >
              <div className="flex-shrink-0">{statusIcon(interview.status)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[13px] font-medium text-foreground truncate">{interview.role}</p>
                  {interview.company && <span className="text-[11px] text-muted-foreground">@ {interview.company}</span>}
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    {interview.mode === "voice" ? <Mic size={10} /> : <Type size={10} />}
                    {interview.mode}
                  </span>
                  <span className="text-muted-foreground/40">·</span>
                  <span className="text-[11px] text-muted-foreground">{typeLabel(interview.type)}</span>
                  <span className="text-muted-foreground/40">·</span>
                  <span className={`text-[11px] font-medium ${difficultyColor(interview.difficulty)}`}>
                    {interview.difficulty.charAt(0).toUpperCase() + interview.difficulty.slice(1)}
                  </span>
                  {interview.createdAt && (
                    <>
                      <span className="text-muted-foreground/40">·</span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(interview.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {interview.questionsAsked ?? 0}/{MAX_QUESTIONS} questions
                </span>
                {interview.status === "completed" ? (
                  <Link
                    to={`/interview/${interview._id}/report`}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary/10 hover:bg-primary/20 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors"
                  >
                    Report <ArrowRight size={10} />
                  </Link>
                ) : (
                  <Link
                    to={`/interview/${interview._id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-warning/10 hover:bg-warning/20 px-2.5 py-1 text-[11px] font-medium text-warning transition-colors"
                  >
                    Resume <ArrowRight size={10} />
                  </Link>
                )}

                {confirmDeleteId === interview._id ? (
                  <div className="flex items-center gap-1">
                    <Button
                      size="xs"
                      variant="destructive"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(interview._id)}
                    >
                      Confirm
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => setConfirmDeleteId(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${interview.role} interview`}
                    onClick={() => setConfirmDeleteId(interview._id)}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-8 w-8 p-0">
            <ChevronLeft size={14} />
          </Button>
          <span className="text-[12px] text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-8 w-8 p-0">
            <ChevronRight size={14} />
          </Button>
        </div>
      )}
    </div>
  );
}
