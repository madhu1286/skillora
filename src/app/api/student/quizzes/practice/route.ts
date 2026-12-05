import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    await requireRole(["student", "admin"]);
    const { practiceQuizId, answers } = await req.json();
    // answers: Record<questionId, selectedIndex>

    const qRes = await query<{
      id: string;
      difficulty: string;
      question_text: string;
      correct_option_index: number;
      explanation: string;
    }>(
      `SELECT id, difficulty, question_text, correct_option_index, explanation
       FROM questions WHERE practice_quiz_id = $1`,
      [practiceQuizId]
    );

    const results = qRes.rows.map((q) => {
      const selected = Number(answers?.[q.id] ?? -1);
      const isCorrect = selected === q.correct_option_index;
      return {
        questionId: q.id,
        difficulty: q.difficulty,
        selectedIndex: selected,
        correctIndex: q.correct_option_index,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const correctCount = results.filter((r) => r.isCorrect).length;

    return NextResponse.json({
      totalQuestions: results.length,
      correctCount,
      results,
      note: "Practice quizzes are for self-learning and do not affect final course completion.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Practice check failed" }, { status: 500 });
  }
}
