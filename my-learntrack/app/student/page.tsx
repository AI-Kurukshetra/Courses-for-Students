"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type EnrollmentRow = {
  course_id: string;
  created_at: string;
  course?: {
    id: string;
    title: string;
    description: string | null;
  }[] | null;
};

type LessonRow = {
  id: string;
  course_id: string;
  title: string;
  order_index: number;
};

type LessonProgressRow = {
  lesson_id: string;
  completed: boolean | null;
  lessons?: {
    course_id: string;
  }[] | null;
};

type NotificationRow = {
  id: string;
  title: string;
  body: string | null;
  created_at: string;
  read: boolean | null;
};

type UserSummary = {
  email: string | null;
  name: string | null;
};

export default function StudentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [progressRows, setProgressRows] = useState<LessonProgressRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [updatingLessonId, setUpdatingLessonId] = useState<string | null>(null);
  const [updatingCourseId, setUpdatingCourseId] = useState<string | null>(null);
  const [startingCourseId, setStartingCourseId] = useState<string | null>(null);
  const [userSummary, setUserSummary] = useState<UserSummary>({
    email: null,
    name: null,
  });

  useEffect(() => {
    const loadStudentData = async () => {
      setError(null);
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        setError(userError.message);
        setLoading(false);
        return;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      setUserId(user.id);
      setUserSummary({
        email: user.email ?? null,
        name: (user.user_metadata?.name as string | undefined) ?? null,
      });

      const { data: enrollmentRows, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("course_id, created_at, course:courses(id, title, description)")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false });

      if (enrollmentError) {
        setError(enrollmentError.message);
        setLoading(false);
        return;
      }

      const resolvedEnrollments = enrollmentRows ?? [];
      setEnrollments(resolvedEnrollments);

      const enrolledCourseIds = resolvedEnrollments
        .map((row) => row.course_id)
        .filter(Boolean);

      if (enrolledCourseIds.length === 0) {
        setLessons([]);
        setProgressRows([]);
      } else {
        const { data: lessonRows, error: lessonError } = await supabase
          .from("lessons")
          .select("id, course_id, title, order_index")
          .in("course_id", enrolledCourseIds)
          .order("order_index", { ascending: true });

        if (lessonError) {
          setError(lessonError.message);
          setLoading(false);
          return;
        }

        setLessons(lessonRows ?? []);

        const { data: progressData, error: progressError } = await supabase
          .from("lesson_progress")
          .select("lesson_id, completed, lessons(course_id)")
          .eq("student_id", user.id);

        if (progressError) {
          setError(progressError.message);
          setLoading(false);
          return;
        }

        setProgressRows(progressData ?? []);
      }

      const { data: notificationRows } = await supabase
        .from("notifications")
        .select("id, title, body, created_at, read")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      setNotifications(notificationRows ?? []);
      setLoading(false);
    };

    loadStudentData();
  }, [router]);

  const courseProgress = useMemo(() => {
    const lessonCountByCourse = new Map<string, number>();
    lessons.forEach((lesson) => {
      lessonCountByCourse.set(
        lesson.course_id,
        (lessonCountByCourse.get(lesson.course_id) ?? 0) + 1
      );
    });

    const completedByCourse = new Map<string, number>();
    progressRows.forEach((row) => {
      const courseId = row.lessons?.[0]?.course_id;
      if (!courseId) return;
      if (row.completed) {
        completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1);
      }
    });

    return enrollments.map((enrollment) => {
      const courseInfo = enrollment.course?.[0] ?? null;
      const totalLessons = lessonCountByCourse.get(enrollment.course_id) ?? 0;
      const completedLessons = completedByCourse.get(enrollment.course_id) ?? 0;
      const progressPct = totalLessons
        ? Math.round((completedLessons / totalLessons) * 100)
        : 0;
      return {
        ...enrollment,
        courseInfo,
        totalLessons,
        completedLessons,
        progressPct,
      };
    });
  }, [enrollments, lessons, progressRows]);

  const overallCompletion = useMemo(() => {
    const totalCourses = courseProgress.length;
    const completedCourses = courseProgress.filter((course) =>
      course.totalLessons > 0 && course.completedLessons === course.totalLessons
    ).length;
    const progressPct = totalCourses
      ? Math.round((completedCourses / totalCourses) * 100)
      : 0;

    return {
      totalCourses,
      completedCourses,
      progressPct,
    };
  }, [courseProgress]);

  const upcomingLessons = useMemo(() => {
    const enrolledCourseIds = new Set(enrollments.map((row) => row.course_id));
    return lessons
      .filter((lesson) => enrolledCourseIds.has(lesson.course_id))
      .slice(0, 5);
  }, [enrollments, lessons]);

  const lessonProgressMap = useMemo(() => {
    const map = new Map<string, boolean>();
    progressRows.forEach((row) => {
      map.set(row.lesson_id, Boolean(row.completed));
    });
    return map;
  }, [progressRows]);

  const lessonsByCourse = useMemo(() => {
    const map = new Map<string, LessonRow[]>();
    lessons.forEach((lesson) => {
      const list = map.get(lesson.course_id) ?? [];
      list.push(lesson);
      map.set(lesson.course_id, list);
    });
    return map;
  }, [lessons]);

  const handleToggleLesson = async (lessonId: string) => {
    if (!userId) return;
    const currentValue = lessonProgressMap.get(lessonId) ?? false;
    setUpdatingLessonId(lessonId);

    const { error } = await supabase
      .from("lesson_progress")
      .upsert(
        {
          student_id: userId,
          lesson_id: lessonId,
          completed: !currentValue,
        },
        { onConflict: "student_id,lesson_id" }
      );

    if (error) {
      setError(error.message);
      setUpdatingLessonId(null);
      return;
    }

    setProgressRows((prev) => {
      const existing = prev.find((row) => row.lesson_id === lessonId);
      if (existing) {
        return prev.map((row) =>
          row.lesson_id === lessonId
            ? { ...row, completed: !currentValue }
            : row
        );
      }
      return [...prev, { lesson_id: lessonId, completed: !currentValue }];
    });

    setUpdatingLessonId(null);
  };

  const handleStartCourse = async (courseId: string) => {
    if (!userId) return;

    const courseLessons = lessons.filter((lesson) => lesson.course_id === courseId);
    if (courseLessons.length === 0) return;

    setStartingCourseId(courseId);

    const payload = courseLessons.map((lesson) => ({
      student_id: userId,
      lesson_id: lesson.id,
      completed: false,
    }));

    const { error } = await supabase
      .from("lesson_progress")
      .upsert(payload, { onConflict: "student_id,lesson_id" });

    if (error) {
      setError(error.message);
      setStartingCourseId(null);
      return;
    }

    setProgressRows((prev) => {
      const map = new Map(prev.map((row) => [row.lesson_id, row]));
      payload.forEach((row) => {
        const existing = map.get(row.lesson_id);
        if (existing) return;
        map.set(row.lesson_id, { lesson_id: row.lesson_id, completed: false });
      });
      return Array.from(map.values());
    });

    setStartingCourseId(null);
  };

  const handleCompleteCourse = async (courseId: string) => {
    if (!userId) return;

    const courseLessons = lessons.filter((lesson) => lesson.course_id === courseId);
    if (courseLessons.length === 0) return;

    setUpdatingCourseId(courseId);

    const payload = courseLessons.map((lesson) => ({
      student_id: userId,
      lesson_id: lesson.id,
      completed: true,
    }));

    const { error } = await supabase
      .from("lesson_progress")
      .upsert(payload, { onConflict: "student_id,lesson_id" });

    if (error) {
      setError(error.message);
      setUpdatingCourseId(null);
      return;
    }

    setProgressRows((prev) => {
      const map = new Map(prev.map((row) => [row.lesson_id, row]));
      payload.forEach((row) => {
        const existing = map.get(row.lesson_id);
        if (existing) {
          map.set(row.lesson_id, { ...existing, completed: true });
        } else {
          map.set(row.lesson_id, { lesson_id: row.lesson_id, completed: true });
        }
      });
      return Array.from(map.values());
    });

    setUpdatingCourseId(null);
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 px-6 py-12 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-[-10%] h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-10%] left-[-5%] h-80 w-80 rounded-full bg-slate-700/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(15,23,42,0.35),transparent_45%)]" />
      </div>
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-emerald-300/80">
              Student Dashboard
            </p>
            <h1 className="text-3xl font-semibold">Your learning hub</h1>
            <p className="text-sm text-slate-300">
              Track progress, keep up with lessons, and stay on schedule.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 text-right md:items-end">
            <div className="text-xs text-slate-300">
              {userSummary.name ?? "Student"}
            </div>
            <div className="text-[11px] text-slate-500">{userSummary.email}</div>
            <div className="flex items-center gap-3">
              <div className="rounded-full border border-white/10 bg-slate-900/70 px-4 py-2 text-xs text-slate-300">
                {loading ? "Loading data..." : "Updated just now"}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="rounded-full border border-white/20 px-4 py-2 text-xs text-white transition hover:border-emerald-300 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signingOut ? "Signing out..." : "Logout"}
              </button>
            </div>
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-5 py-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-400">
              Enrolled courses
            </p>
            <h2 className="mt-4 text-3xl font-semibold">
              {courseProgress.length}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Courses currently in your library.
            </p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-400">
              Lessons completed
            </p>
            <h2 className="mt-4 text-3xl font-semibold">
              {courseProgress.reduce((total, item) => total + item.completedLessons, 0)}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Total lessons marked as done.
            </p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-400">
              Course completion
            </p>
            <h2 className="mt-4 text-3xl font-semibold">
              {overallCompletion.progressPct}%
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {overallCompletion.completedCourses} of {overallCompletion.totalCourses} courses done.
            </p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Your courses</h2>
              <span className="text-xs text-slate-400">
                {loading ? "Loading..." : `${courseProgress.length} courses`}
              </span>
            </div>
            <div className="mt-6 space-y-4">
              {courseProgress.length === 0 && !loading && (
                <p className="text-sm text-slate-400">
                  You are not enrolled in any courses yet.
                </p>
              )}
              {courseProgress.map((course) => (
                <div
                  key={course.course_id}
                  className="rounded-2xl border border-white/5 bg-slate-950/60 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">
                        {course.courseInfo?.title ?? "Untitled course"}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {course.courseInfo?.description ?? "No description provided."}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="rounded-full border border-emerald-400/40 px-3 py-1 text-xs text-emerald-200">
                        {course.progressPct}% complete
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartCourse(course.course_id)}
                          disabled={startingCourseId === course.course_id}
                          className="rounded-full border border-white/20 px-3 py-1 text-[11px] text-white transition hover:border-emerald-300 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {startingCourseId === course.course_id
                            ? "Starting..."
                            : "Start course"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCompleteCourse(course.course_id)}
                          disabled={updatingCourseId === course.course_id}
                          className="rounded-full border border-white/20 px-3 py-1 text-[11px] text-white transition hover:border-emerald-300 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {updatingCourseId === course.course_id
                            ? "Completing..."
                            : "Mark course complete"}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 h-2 w-full rounded-full bg-slate-800">
                    <div
                      className="h-2 rounded-full bg-emerald-400"
                      style={{ width: `${course.progressPct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex text-xs text-slate-400">
                    {course.completedLessons} of {course.totalLessons} lessons complete
                  </div>
                  <div className="mt-4 space-y-2">
                    {lessons
                      .filter((lesson) => lesson.course_id === course.course_id)
                      .map((lesson) => {
                        const completed = lessonProgressMap.get(lesson.id) ?? false;
                        return (
                          <label
                            key={lesson.id}
                            className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/60 px-3 py-2 text-xs"
                          >
                            <span>{lesson.title}</span>
                            <input
                              type="checkbox"
                              checked={completed}
                              onChange={() => handleToggleLesson(lesson.id)}
                              disabled={updatingLessonId === lesson.id}
                              className="h-4 w-4 accent-emerald-400"
                            />
                          </label>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
              <h2 className="text-xl font-semibold">Upcoming lessons</h2>
              <div className="mt-4 space-y-3">
                {upcomingLessons.length === 0 && !loading && (
                  <p className="text-sm text-slate-400">No lessons queued yet.</p>
                )}
                {upcomingLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="rounded-2xl border border-white/5 bg-slate-950/60 p-3"
                  >
                    <p className="text-sm font-semibold">{lesson.title}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Lesson {lesson.order_index}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
              <h2 className="text-xl font-semibold">Insights</h2>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Weekly streak: <span className="text-white">3 sessions</span>
                </div>
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Focus area: <span className="text-white">Client communication</span>
                </div>
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Next milestone: <span className="text-white">Stakeholder alignment</span>
                </div>
              </div>
            </section>

          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
              <h2 className="text-xl font-semibold">Course list</h2>
              <div className="mt-4 overflow-hidden rounded-2xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/80 text-[11px] uppercase tracking-[0.2em] text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Course</th>
                      <th className="px-4 py-3">Lessons</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {courseProgress.map((course) => (
                      <tr key={course.course_id} className="bg-slate-950/40">
                        <td className="px-4 py-3">
                          <p className="text-sm text-white">
                            {course.courseInfo?.title ?? "Untitled course"}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {course.courseInfo?.description ?? "No description provided."}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {(lessonsByCourse.get(course.course_id) ?? []).map((lesson) => (
                              <span
                                key={lesson.id}
                                className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-slate-300"
                              >
                                {lesson.title}
                              </span>
                            ))}
                            {(lessonsByCourse.get(course.course_id) ?? []).length === 0 && (
                              <span className="text-[11px] text-slate-500">No lessons yet.</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </section>
      </div>
    </div>
  );
}
