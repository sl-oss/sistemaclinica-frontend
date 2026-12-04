import DynamicQuestion from "./DynamicQuestion";
import SectionCard from "./SectionCard";

export default function QuestionSection({ config, values, onChange }) {
  return (
    <SectionCard title={config.title} description={config.description}>
      <div className="grid gap-3">
        {config.questions.map((question) => (
          <DynamicQuestion key={question.codigo} question={question} values={values} onChange={onChange} />
        ))}
      </div>
    </SectionCard>
  );
}
