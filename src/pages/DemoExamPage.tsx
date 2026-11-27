import { Alert, Box, Button } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import ExamRunner from '../components/ExamRunner';
import Lobby from '../components/Lobby';
import Summary from '../components/Summary';
import { DEMO_EXAMS, DEMO_KEYS, DEMO_QUESTIONS } from '../lib/demo';
import { gradeLocally } from '../lib/grading';
import type { Answer, GradeResult } from '../lib/types';

/** Fully client-side demo of the exam runner (sample keys live in the browser - never used for real exams). */
export default function DemoExamPage() {
  const { id = 'demo-ds' } = useParams();
  const exam = DEMO_EXAMS.find((e) => e.id === id);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [done, setDone] = useState<{ auto: boolean } | null>(null);
  const [answers, setAnswers] = useState<Map<string, Answer>>(new Map());
  const [results, setResults] = useState<Map<string, GradeResult>>(new Map());
  const [tel, setTel] = useState({ tabSwitches: 0, blurs: 0, pastes: 0, fullscreenExits: 0 });

  if (!exam || exam.id !== 'demo-ds') {
    return <Box sx={{ maxWidth: 640, mx: 'auto' }}><Alert severity="info">This sample exam is for display only. Try the Data Structures demo instead.</Alert><Button component={RouterLink} to="/demo/demo-ds" variant="contained" sx={{ mt: 2 }}>Open the demo exam</Button></Box>;
  }
  if (done) return <Summary exam={exam} questions={DEMO_QUESTIONS} answers={answers} results={results} auto={done.auto} demo />;
  if (!startedAt) return <Lobby exam={exam} onStart={() => setStartedAt(Date.now())} who="Demo student (O230000)" note={<Alert severity="success" sx={{ mt: 2 }}>Demo mode — answers are graded by the built-in analyzer in your browser and nothing is saved.</Alert>} />;

  return (
    <ExamRunner
      exam={exam} questions={DEMO_QUESTIONS} startedAtMs={startedAt} serverOffsetMs={0}
      answers={answers} results={results} draftKey="rol-draft-demo" instant studentLabel="Demo student"
      initialTelemetry={tel} onTelemetry={(t) => setTel(t)}
      onSubmitAnswer={async (q, a) => {
        await new Promise((r) => setTimeout(r, 650));
        setAnswers((m) => new Map(m).set(q.id, { ...a, submittedAt: null }));
        setResults((m) => new Map(m).set(q.id, gradeLocally(q, DEMO_KEYS[q.id], { ...a, submittedAt: null })));
      }}
      onFinish={async (auto) => setDone({ auto })}
    />
  );
}
