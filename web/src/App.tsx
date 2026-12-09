import { useRef, useState } from 'react';
import {
  calculateRisk,
  type PatientInput,
  type RiskResult,
} from './lib/framingham';
import { fetchRisk, fetchExplanation, type Explanation } from './lib/api';
import { initialForm, type FormState } from './lib/form';
import { RiskForm } from './components/RiskForm';
import { RiskResult as RiskResultCard } from './components/RiskResult';
import { saveMessages, type SaveStatus } from './lib/saveStatus';
import { HistoryTable } from './components/HistoryTable';
import { useEntranceAnimation } from './hooks/useEntranceAnimation';
import { useAssessmentHistory } from './hooks/useAssessmentHistory';

function App() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [result, setResult] = useState<RiskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedInput, setSubmittedInput] = useState<PatientInput | null>(null);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  // Increases on every Calculate/Reset so a slow save from an earlier
  // calculation can't overwrite the status of a newer one.
  const runRef = useRef(0);

  const pageRef = useEntranceAnimation<HTMLElement>();
  const { history, reload } = useAssessmentHistory();

  // One live region, mounted from the start, so screen readers hear the result
  // and the save progress. A region added together with its text is often skipped.
  let announcement = '';
  if (result) {
    const summary = `${result.level} risk. 10-year risk ${result.riskPercent}%. Heart age ${result.heartAge}.`;
    // "Saved" can come ~30 s later, after the result was already read out; a
    // failure can come at once, so it keeps the result in the same message.
    if (saveStatus === 'idle') announcement = summary;
    else if (saveStatus === 'saved') announcement = saveMessages.saved;
    else announcement = `${summary} ${saveMessages[saveStatus]}`;
  }

  const update = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const input: PatientInput = {
      age: parseFloat(form.age),
      sex: form.sex,
      bpTreated: form.bpTreated,
      systolicBp: parseFloat(form.systolicBp),
      totalCholesterol: parseFloat(form.totalCholesterol),
      hdl: parseFloat(form.hdl),
      smoker: form.smoker,
      diabetic: form.diabetic,
    };

    if (
      [input.age, input.systolicBp, input.totalCholesterol, input.hdl].some(
        Number.isNaN
      )
    ) {
      setError('Please fill in age, systolic BP, total cholesterol and HDL.');
      return;
    }

    // The in-browser calculator gives exactly the same results as the API
    // (checked across every input combination), so show the result at once
    // instead of waiting for the server, which can take ~30 s to wake up on
    // Render's free plan. The API call then saves it to the history.
    let local: RiskResult;
    try {
      local = calculateRisk(input);
    } catch (validationError) {
      setResult(null);
      setExplanation(null);
      setError(validationError instanceof Error ? validationError.message : 'Could not calculate the risk score.');
      return;
    }

    // Pressing Calculate again with the same values while the save is still
    // running would only add a duplicate history row.
    if (saveStatus === 'saving' && JSON.stringify(input) === JSON.stringify(submittedInput)) {
      return;
    }

    setSubmittedInput(input);
    setExplanation(null);
    setResult(local);

    const run = ++runRef.current;
    setSaveStatus('saving');
    try {
      await fetchRisk(input);
      if (run !== runRef.current) return;
      setSaveStatus('saved');
      reload();
    } catch {
      if (run === runRef.current) setSaveStatus('failed');
    }
  };

  const onReset = () => {
    runRef.current += 1;
    setSaveStatus('idle');
    setForm(initialForm);
    setResult(null);
    setError(null);
    setExplanation(null);
    setSubmittedInput(null);
  };

  const onExplain = async () => {
    if (!submittedInput) return;
    setExplaining(true);
    setExplanation(null);
    try {
      setExplanation(await fetchExplanation(submittedInput));
    } catch {
      setError('Could not generate an explanation right now. Please try again.');
    } finally {
      setExplaining(false);
    }
  };

  return (
    <main ref={pageRef} className="mx-auto max-w-[980px] px-4 pt-8 pb-16">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <header data-enter className="mb-6 text-center">
        <h1 className="m-0 text-[1.9rem] font-bold text-ink">
          Framingham Risk Calculator
        </h1>
        <p className="mt-1 mb-0 text-muted">
          10-year cardiovascular disease risk estimate
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[1.4fr_1fr]">
        <RiskForm
          form={form}
          error={error}
          onChange={update}
          onSubmit={onSubmit}
          onReset={onReset}
        />
        <RiskResultCard
          result={result}
          name={form.name}
          explanation={explanation}
          explaining={explaining}
          saveStatus={saveStatus}
          onExplain={onExplain}
        />
      </div>

      <HistoryTable history={history} />
    </main>
  );
}

export default App;
