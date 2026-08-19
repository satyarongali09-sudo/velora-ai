"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Circle,
  FolderKanban,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import {
  type CreateProjectInput,
  type UpdateProjectInput,
} from "@/features/projects/schemas";
import type {
  Project,
  ProjectDetail,
  ProjectStatus,
  ProjectSummary,
} from "@/features/projects/types";
import {
  getProjectDetailQueryKey,
  getProjectsQueryKey,
  useProjectsQuery,
} from "@/features/projects/hooks/use-projects-query";
import {
  createProjectAction,
  deleteProjectAction,
  getProjectDetailAction,
  updateProjectAction,
} from "@/server/actions/project-actions";
import {
  createTaskAction,
  updateTaskAction,
} from "@/server/actions/task-actions";
import { getTasksQueryKey } from "@/features/tasks/hooks/use-tasks-query";
import type { Task, TaskPriority } from "@/features/tasks/types";

const projectStatusOptions: ProjectStatus[] = [
  "active",
  "paused",
  "completed",
  "archived",
];

const taskPriorityOptions: TaskPriority[] = [
  "low",
  "medium",
  "high",
  "critical",
];

type ProjectsSurfaceProps = {
  userId: string;
  initialProjects: ProjectSummary[];
  initialError?: string;
};

type ProjectFormValues = Pick<
  CreateProjectInput,
  "name" | "description" | "status"
>;

function isCompleted(task: Task) {
  return task.status === "completed";
}

function statusLabel(status: ProjectStatus) {
  return status.replace("_", " ");
}

function projectSummaryFrom(project: Project): ProjectSummary {
  return {
    ...project,
    taskCount: 0,
    completedTaskCount: 0,
  };
}

export function ProjectsSurface({
  userId,
  initialProjects,
  initialError,
}: ProjectsSurfaceProps) {
  const queryClient = useQueryClient();
  const projectsQueryKey = getProjectsQueryKey(userId);
  const tasksQueryKey = getTasksQueryKey(userId);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(
    initialError ?? null,
  );

  const projectsQuery = useProjectsQuery({
    userId,
    initialProjects,
    initialError,
  });
  const projects = projectsQuery.data ?? [];
  const selectedProject = selectedProjectId
    ? (projects.find((project) => project.id === selectedProjectId) ?? null)
    : null;
  const detailQueryKey = getProjectDetailQueryKey(
    userId,
    selectedProject?.id ?? "none",
  );
  const detailQuery = useQuery<ProjectDetail, Error>({
    queryKey: detailQueryKey,
    queryFn: async () => {
      if (!selectedProject) {
        throw new Error("Choose a project first.");
      }

      return getProjectDetailAction({ id: selectedProject.id });
    },
    enabled: Boolean(selectedProject),
    staleTime: 30_000,
  });

  const createProject = useMutation({
    mutationFn: createProjectAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (project) => {
      queryClient.setQueryData<ProjectSummary[]>(
        projectsQueryKey,
        (current = []) => [
          projectSummaryFrom(project),
          ...current.filter((item) => item.id !== project.id),
        ],
      );
      setComposerOpen(false);
      setSelectedProjectId(project.id);
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: projectsQueryKey }),
  });

  const updateProject = useMutation({
    mutationFn: updateProjectAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (project) => {
      queryClient.setQueryData<ProjectSummary[]>(
        projectsQueryKey,
        (current = []) =>
          current.map((item) =>
            item.id === project.id
              ? {
                  ...project,
                  taskCount: item.taskCount,
                  completedTaskCount: item.completedTaskCount,
                }
              : item,
          ),
      );
      queryClient.setQueryData<ProjectDetail>(detailQueryKey, (detail) =>
        detail ? { ...detail, project } : detail,
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: projectsQueryKey }),
  });

  const deleteProject = useMutation({
    mutationFn: deleteProjectAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (_data, { id }) => {
      queryClient.setQueryData<ProjectSummary[]>(
        projectsQueryKey,
        (current = []) => current.filter((project) => project.id !== id),
      );
      queryClient.removeQueries({
        queryKey: getProjectDetailQueryKey(userId, id),
      });
      setSelectedProjectId(null);
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: projectsQueryKey }),
  });

  const createProjectTask = useMutation({
    mutationFn: createTaskAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (task) => {
      queryClient.setQueryData<ProjectDetail>(detailQueryKey, (detail) =>
        detail
          ? {
              ...detail,
              tasks: [
                task,
                ...detail.tasks.filter((item) => item.id !== task.id),
              ],
            }
          : detail,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: projectsQueryKey });
      void queryClient.invalidateQueries({ queryKey: detailQueryKey });
      void queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },
  });

  const updateProjectTask = useMutation({
    mutationFn: updateTaskAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (task) => {
      queryClient.setQueryData<ProjectDetail>(detailQueryKey, (detail) =>
        detail
          ? {
              ...detail,
              tasks: detail.tasks.map((item) =>
                item.id === task.id ? task : item,
              ),
            }
          : detail,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: projectsQueryKey });
      void queryClient.invalidateQueries({ queryKey: detailQueryKey });
      void queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },
  });

  const visibleError =
    actionError ??
    (projectsQuery.error as Error | null)?.message ??
    (detailQuery.error as Error | null)?.message;

  if (selectedProject) {
    const detail = detailQuery.data;
    const projectTasks = detail?.tasks ?? [];
    const completedTaskCount = projectTasks.filter(isCompleted).length;

    return (
      <motion.div
        className="space-y-6"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <Button
          type="button"
          variant="ghost"
          className="gap-2 rounded-full"
          onClick={() => setSelectedProjectId(null)}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All projects
        </Button>

        {visibleError ? (
          <ErrorNotice
            message={visibleError}
            onRetry={() => {
              setActionError(null);
              void detailQuery.refetch();
            }}
          />
        ) : null}

        {detailQuery.isLoading ? <ProjectDetailSkeleton /> : null}

        {detail ? (
          <>
            <ProjectDetailHeader
              project={detail.project}
              taskCount={projectTasks.length}
              completedTaskCount={completedTaskCount}
              pending={updateProject.isPending || deleteProject.isPending}
              onSave={(input) => updateProject.mutateAsync(input)}
              onDelete={(id) => deleteProject.mutate({ id })}
            />
            <ProjectTaskList
              project={detail.project}
              tasks={projectTasks}
              creating={createProjectTask.isPending}
              updating={updateProjectTask.isPending}
              onCreate={async (task) => {
                await createProjectTask.mutateAsync(task);
              }}
              onToggle={(task) =>
                updateProjectTask.mutate({
                  id: task.id,
                  status: task.status === "completed" ? "inbox" : "completed",
                })
              }
            />
          </>
        ) : null}
      </motion.div>
    );
  }

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <DashboardCard tier="hero" className="p-7 lg:p-9">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Projects
            </p>
            <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-foreground lg:text-5xl">
              Give meaningful work a home.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Projects organize the tasks you choose to carry together. They are
              private to your account and stay available across sessions.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 rounded-full px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            New project
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <ProjectForm
              key="project-composer"
              pending={createProject.isPending}
              submitLabel="Create project"
              onCancel={() => setComposerOpen(false)}
              onSubmit={async (project) => {
                await createProject.mutateAsync(project);
              }}
            />
          ) : null}
        </AnimatePresence>

        {visibleError ? (
          <ErrorNotice
            message={visibleError}
            onRetry={() => {
              setActionError(null);
              void projectsQuery.refetch();
            }}
          />
        ) : null}

        {projectsQuery.isLoading ? <ProjectsSkeleton /> : null}

        {!projectsQuery.isLoading ? (
          projects.length ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onOpen={(id) => setSelectedProjectId(id)}
                />
              ))}
            </div>
          ) : (
            <EmptyProjectsState onCreate={() => setComposerOpen(true)} />
          )
        ) : null}
      </DashboardCard>
    </motion.div>
  );
}

function ProjectCard({
  project,
  onOpen,
}: {
  project: ProjectSummary;
  onOpen: (id: string) => void;
}) {
  const hasTasks = project.taskCount > 0;
  const completion = hasTasks
    ? Math.round((project.completedTaskCount / project.taskCount) * 100)
    : 0;

  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      className="min-h-60 rounded-[30px] bg-velora-linen p-5 text-left transition hover:bg-white hover:shadow-[0_18px_55px_rgba(15,15,16,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onOpen(project.id)}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="grid size-11 place-items-center rounded-full bg-white text-foreground">
          <FolderKanban aria-hidden="true" className="size-5" />
        </span>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-muted-foreground">
          {statusLabel(project.status)}
        </span>
      </div>
      <h2 className="mt-8 truncate text-2xl font-extrabold tracking-tight text-foreground">
        {project.name}
      </h2>
      <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
        {project.description || "No description yet."}
      </p>
      <div className="mt-6">
        {hasTasks ? (
          <>
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>
                {project.taskCount} task{project.taskCount === 1 ? "" : "s"}
              </span>
              <span>{project.completedTaskCount} complete</span>
            </div>
            <div
              className="mt-2 h-1.5 rounded-full bg-white"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-black"
                style={{ width: `${completion}%` }}
              />
            </div>
          </>
        ) : (
          <p className="text-xs font-semibold text-muted-foreground">
            No tasks yet
          </p>
        )}
      </div>
    </motion.button>
  );
}

function ProjectDetailHeader({
  project,
  taskCount,
  completedTaskCount,
  pending,
  onSave,
  onDelete,
}: {
  project: Project;
  taskCount: number;
  completedTaskCount: number;
  pending: boolean;
  onSave: (input: UpdateProjectInput) => Promise<Project>;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const hasTasks = taskCount > 0;
  const completion = hasTasks
    ? Math.round((completedTaskCount / taskCount) * 100)
    : 0;

  return (
    <DashboardCard tier="hero" className="p-7 lg:p-9">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Project workspace
          </p>
          <h1 className="mt-3 truncate text-4xl font-extrabold tracking-tight text-foreground lg:text-5xl">
            {project.name}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            {project.description || "No description yet."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            <span className="rounded-full bg-velora-linen px-3 py-1 capitalize">
              {statusLabel(project.status)}
            </span>
            <span className="rounded-full bg-velora-linen px-3 py-1">
              Updated {project.updated_at.slice(0, 10)}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            disabled={pending}
            onClick={() => setEditing((current) => !current)}
            aria-label={`Edit ${project.name}`}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-destructive hover:text-destructive"
            disabled={pending}
            onClick={() => onDelete(project.id)}
            aria-label={`Delete ${project.name}`}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <ProjectMetric
          label="Tasks"
          value={hasTasks ? `${taskCount}` : "None"}
        />
        <ProjectMetric label="Completed" value={`${completedTaskCount}`} />
        <ProjectMetric
          label="Progress"
          value={hasTasks ? `${completion}%` : "No tasks yet"}
        />
      </div>

      <AnimatePresence initial={false}>
        {editing ? (
          <ProjectForm
            key={`project-editor-${project.id}`}
            project={project}
            pending={pending}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={async (values) => {
              await onSave({ id: project.id, ...values });
              setEditing(false);
            }}
          />
        ) : null}
      </AnimatePresence>
    </DashboardCard>
  );
}

function ProjectMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[24px] bg-velora-linen p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-extrabold tracking-tight text-foreground">
        {value}
      </p>
    </div>
  );
}

function ProjectForm({
  project,
  pending,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  project?: Project;
  pending: boolean;
  submitLabel: string;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState<ProjectStatus>(
    project?.status ?? "active",
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await onSubmit({
        name,
        description: description.trim() || null,
        status,
      });
    } catch {
      // Mutation state exposes the failure while preserving the form draft.
    }
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
      className="mt-7 overflow-hidden rounded-[28px] border border-black/[0.06] bg-velora-linen p-4"
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_150px]">
        <label>
          <span className="sr-only">Project name</span>
          <input
            autoFocus
            required
            maxLength={160}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name your project"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="sr-only" htmlFor="project-status">
          Project status
        </label>
        <select
          id="project-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as ProjectStatus)}
          className="h-11 rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {projectStatusOptions.map((option) => (
            <option key={option} value={option}>
              {statusLabel(option)}
            </option>
          ))}
        </select>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Project description</span>
        <textarea
          maxLength={4_000}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Add a short description (optional)"
          className="w-full resize-y rounded-[20px] border border-black/[0.08] bg-white px-4 py-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          className="rounded-full"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={pending || !name.trim()}
          className="gap-2 rounded-full"
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          {pending ? "Saving..." : submitLabel}
        </Button>
      </div>
    </motion.form>
  );
}

function ProjectTaskList({
  project,
  tasks,
  creating,
  updating,
  onCreate,
  onToggle,
}: {
  project: Project;
  tasks: Task[];
  creating: boolean;
  updating: boolean;
  onCreate: (input: {
    title: string;
    priority: TaskPriority;
    status: "inbox";
    projectId: string;
  }) => Promise<void>;
  onToggle: (task: Task) => void;
}) {
  return (
    <DashboardCard className="p-7 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Project tasks
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
            Keep the work connected.
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {tasks.length} task{tasks.length === 1 ? "" : "s"}
        </p>
      </div>

      <ProjectTaskComposer
        projectId={project.id}
        pending={creating}
        onSubmit={onCreate}
      />

      {tasks.length ? (
        <motion.ul layout className="mt-6 space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <motion.li
                key={task.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="flex items-center gap-3 rounded-[24px] bg-velora-linen p-3"
              >
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => onToggle(task)}
                  aria-label={`${isCompleted(task) ? "Mark incomplete" : "Complete"} ${task.title}`}
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-muted-foreground transition hover:bg-black hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  {isCompleted(task) ? (
                    <Check aria-hidden="true" className="size-4" />
                  ) : (
                    <Circle aria-hidden="true" className="size-4" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-bold ${
                      isCompleted(task)
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold capitalize text-muted-foreground">
                    {task.priority} priority
                  </p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <div className="mt-6 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
          <Check
            aria-hidden="true"
            className="mx-auto size-5 text-muted-foreground"
          />
          <p className="mt-3 text-sm font-bold text-foreground">
            No tasks in this project yet.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create the first task to give this project momentum.
          </p>
        </div>
      )}
    </DashboardCard>
  );
}

function ProjectTaskComposer({
  projectId,
  pending,
  onSubmit,
}: {
  projectId: string;
  pending: boolean;
  onSubmit: (input: {
    title: string;
    priority: TaskPriority;
    status: "inbox";
    projectId: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await onSubmit({ title, priority, status: "inbox", projectId });
      setTitle("");
    } catch {
      // Mutation state exposes the failure while preserving the form draft.
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 flex flex-col gap-3 sm:flex-row">
      <label className="min-w-0 flex-1">
        <span className="sr-only">Task title</span>
        <input
          required
          maxLength={240}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Create a task for this project"
          className="h-11 w-full rounded-full border border-black/[0.08] bg-velora-linen px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <label className="sr-only" htmlFor="project-task-priority">
        Task priority
      </label>
      <select
        id="project-task-priority"
        value={priority}
        onChange={(event) => setPriority(event.target.value as TaskPriority)}
        className="h-11 rounded-full border border-black/[0.08] bg-velora-linen px-4 text-sm font-semibold capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {taskPriorityOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        disabled={pending || !title.trim()}
        className="h-11 gap-2 rounded-full px-5"
      >
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : null}
        {pending ? "Creating..." : "Create task"}
      </Button>
    </form>
  );
}

function EmptyProjectsState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mt-8 rounded-[30px] border border-dashed border-black/[0.12] bg-velora-linen px-6 py-12 text-center">
      <FolderKanban
        aria-hidden="true"
        className="mx-auto size-6 text-muted-foreground"
      />
      <h2 className="mt-4 text-xl font-extrabold tracking-tight text-foreground">
        No projects yet.
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        Create your first project when a group of tasks deserves a shared home.
      </p>
      <Button
        type="button"
        variant="ghost"
        className="mt-5 gap-2 rounded-full"
        onClick={onCreate}
      >
        <Plus aria-hidden="true" className="size-4" />
        Create your first project
      </Button>
    </div>
  );
}

function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      <span className="flex items-center gap-2 font-medium">
        <AlertTriangle aria-hidden="true" className="size-4" />
        {message}
      </span>
      <Button type="button" size="sm" variant="ghost" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function ProjectsSkeleton() {
  return (
    <div
      className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
      role="status"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="velora-skeleton h-60 rounded-lg"
        />
      ))}
      <span className="sr-only">Loading projects</span>
    </div>
  );
}

function ProjectDetailSkeleton() {
  return (
    <div className="space-y-6" role="status">
      <div className="velora-skeleton h-80 rounded-lg" />
      <div className="velora-skeleton h-72 rounded-lg" />
      <span className="sr-only">Loading project</span>
    </div>
  );
}
