"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Course = {
  id: string;
  title: string;
};

type Lesson = {
  title: string;
  content: string;
  orderIndex: string;
  courseId: string;
};

type CourseDetail = {
  id: string;
  title: string;
  lessons: { id: string; title: string }[];
  enrollments: { count: number }[];
};

type UserSummary = {
  email: string | null;
  name: string | null;
};

export default function InstructorPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseDetails, setCourseDetails] = useState<CourseDetail[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [lesson, setLesson] = useState<Lesson>({
    title: "",
    content: "",
    orderIndex: "1",
    courseId: "",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [loadingCourse, setLoadingCourse] = useState(false);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userSummary, setUserSummary] = useState<UserSummary>({
    email: null,
    name: null,
  });

  useEffect(() => {
    const loadData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setUserId(user.id);
      setUserSummary({
        email: user.email ?? null,
        name: (user.user_metadata?.name as string | undefined) ?? null,
      });

      const { data: courseRows } = await supabase
        .from("courses")
        .select("id, title")
        .eq("instructor_id", user.id)
        .order("created_at", { ascending: false });

      if (courseRows) {
        setCourses(courseRows);
        if (courseRows.length && !lesson.courseId) {
          setLesson((prev) => ({ ...prev, courseId: courseRows[0].id }));
        }
      }

      const { data: detailRows } = await supabase
        .from("courses")
        .select("id, title, lessons(id, title), enrollments(count)")
        .eq("instructor_id", user.id)
        .order("created_at", { ascending: false });

      if (detailRows) {
        setCourseDetails(detailRows as CourseDetail[]);
      }
    };

    loadData();
  }, [router, lesson.courseId]);

  const courseSummary = useMemo(() => {
    return courseDetails.map((course) => ({
      id: course.id,
      title: course.title,
      lessons: course.lessons ?? [],
      studentCount: course.enrollments?.[0]?.count ?? 0,
    }));
  }, [courseDetails]);

  const insights = useMemo(() => {
    const totalLessons = courseSummary.reduce(
      (total, course) => total + course.lessons.length,
      0
    );
    const totalStudents = courseSummary.reduce(
      (total, course) => total + course.studentCount,
      0
    );

    return {
      totalCourses: courseSummary.length,
      totalLessons,
      totalStudents,
    };
  }, [courseSummary]);

  const onCreateCourse = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);

    if (!userId) {
      setMessage("Please sign in again.");
      return;
    }

    setLoadingCourse(true);

    try {
      const { data, error } = await supabase
        .from("courses")
        .insert({
          title: courseTitle.trim(),
          description: courseDescription.trim() || null,
          instructor_id: userId,
        })
        .select("id, title")
        .single();

      if (error) throw error;

      if (data) {
        setCourses((prev) => [data, ...prev]);
        setLesson((prev) => ({ ...prev, courseId: data.id }));
      }

      setCourseTitle("");
      setCourseDescription("");
      setMessage("Course created.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create course.");
    } finally {
      setLoadingCourse(false);
    }
  };

  const onCreateLesson = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);

    if (!userId) {
      setMessage("Please sign in again.");
      return;
    }

    if (!lesson.courseId) {
      setMessage("Select a course before creating a lesson.");
      return;
    }

    setLoadingLesson(true);

    try {
      const orderIndex = Number(lesson.orderIndex);
      const { error } = await supabase.from("lessons").insert({
        course_id: lesson.courseId,
        title: lesson.title.trim(),
        content: lesson.content.trim() || null,
        order_index: Number.isFinite(orderIndex) ? orderIndex : 1,
        instructor_id: userId,
      });

      if (error) throw error;

      setLesson({
        title: "",
        content: "",
        orderIndex: "1",
        courseId: lesson.courseId,
      });
      setMessage("Lesson created.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create lesson.");
    } finally {
      setLoadingLesson(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 px-6 py-12 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 left-[-5%] h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-10%] right-[-8%] h-80 w-80 rounded-full bg-slate-700/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(15,23,42,0.35),transparent_45%)]" />
      </div>
      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-8">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.4em] text-emerald-300/80">
              Instructor Console
            </p>
            <h1 className="text-3xl font-semibold">Build your course library</h1>
            <p className="text-sm text-slate-300">
              Create courses, add lessons, and manage your teaching content.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 text-right md:items-end">
            <div className="text-xs text-slate-300">
              {userSummary.name ?? "Instructor"}
            </div>
            <div className="text-[11px] text-slate-500">{userSummary.email}</div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="rounded-full border border-white/20 px-4 py-2 text-xs text-white transition hover:border-emerald-300 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
        </header>

        {message && (
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 px-5 py-4 text-sm text-slate-200">
            {message}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <h2 className="text-xl font-semibold">Create a course</h2>
            <form onSubmit={onCreateCourse} className="mt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="courseTitle">
                  Course title
                </label>
                <input
                  id="courseTitle"
                  type="text"
                  value={courseTitle}
                  onChange={(event) => setCourseTitle(event.target.value)}
                  placeholder="Intro to Product Design"
                  required
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="courseDescription">
                  Description
                </label>
                <textarea
                  id="courseDescription"
                  value={courseDescription}
                  onChange={(event) => setCourseDescription(event.target.value)}
                  rows={4}
                  placeholder="What will students learn?"
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loadingCourse}
                className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loadingCourse ? "Creating..." : "Create course"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <h2 className="text-xl font-semibold">Create a lesson</h2>
            <form onSubmit={onCreateLesson} className="mt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="lessonCourse">
                  Course
                </label>
                <select
                  id="lessonCourse"
                  value={lesson.courseId}
                  onChange={(event) =>
                    setLesson((prev) => ({ ...prev, courseId: event.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="">Select a course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="lessonTitle">
                  Lesson title
                </label>
                <input
                  id="lessonTitle"
                  type="text"
                  value={lesson.title}
                  onChange={(event) =>
                    setLesson((prev) => ({ ...prev, title: event.target.value }))
                  }
                  placeholder="Getting started"
                  required
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="lessonContent">
                  Lesson content
                </label>
                <textarea
                  id="lessonContent"
                  value={lesson.content}
                  onChange={(event) =>
                    setLesson((prev) => ({ ...prev, content: event.target.value }))
                  }
                  rows={4}
                  placeholder="Lesson outline or notes"
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="lessonOrder">
                  Lesson order
                </label>
                <input
                  id="lessonOrder"
                  type="number"
                  min={1}
                  value={lesson.orderIndex}
                  onChange={(event) =>
                    setLesson((prev) => ({ ...prev, orderIndex: event.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loadingLesson}
                className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loadingLesson ? "Creating..." : "Create lesson"}
              </button>
            </form>
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Courses overview</h2>
              <span className="text-xs text-slate-400">
                {courseSummary.length} courses
              </span>
            </div>
            <div className="mt-4 overflow-hidden rounded-2xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/80 text-[11px] uppercase tracking-[0.2em] text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Lessons</th>
                    <th className="px-4 py-3">Students</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {courseSummary.map((course) => (
                    <tr key={course.id} className="bg-slate-950/40">
                      <td className="px-4 py-3">
                        <p className="text-sm text-white">{course.title}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {course.lessons.length === 0 && (
                            <span className="text-[11px] text-slate-500">No lessons yet.</span>
                          )}
                          {course.lessons.map((lesson) => (
                            <span
                              key={lesson.id}
                              className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-slate-300"
                            >
                              {lesson.title}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-200">
                        {course.studentCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="flex flex-col gap-6">
            <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
              <h2 className="text-lg font-semibold">Insights</h2>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Total courses: <span className="text-white">{insights.totalCourses}</span>
                </div>
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Total lessons: <span className="text-white">{insights.totalLessons}</span>
                </div>
                <div className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Active enrollments: <span className="text-white">{insights.totalStudents}</span>
                </div>
              </div>
            </section>
            <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
              <h2 className="text-lg font-semibold">Focus this week</h2>
              <ul className="mt-4 space-y-3 text-sm text-slate-300">
                <li className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Review client communication modules.
                </li>
                <li className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Publish a new negotiation exercise.
                </li>
                <li className="rounded-2xl border border-white/5 bg-slate-950/60 px-4 py-3">
                  Check progress for at-risk students.
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
