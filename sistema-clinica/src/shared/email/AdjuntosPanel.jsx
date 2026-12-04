export default function AdjuntosPanel({ value = [], onChange }) {
  const add = (files) => onChange?.([...value, ...Array.from(files || [])]);
  const remove = (index) => onChange?.(value.filter((_, i) => i !== index));
  return <div className="ec-attachments">
    <label className="ec-attach-button">📎 Adjuntar archivos<input type="file" multiple hidden onChange={(e)=>add(e.target.files)}/></label>
    <div className="ec-file-list">{value.map((file,index)=><span key={`${file.name}-${index}`}>{file.name}<small>{Math.max(1,Math.round(file.size/1024))} KB</small><button onClick={()=>remove(index)}>×</button></span>)}</div>
  </div>;
}
