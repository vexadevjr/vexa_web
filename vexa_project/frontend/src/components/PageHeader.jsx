export default function PageHeader({ title, description }) {
  return (
    <div className="vx-page-head">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  )
}
