import { Link } from 'react-router'

export default function Equipment() {
  return (
    <>
      <h1>Equipment</h1>
      <Link
        to="/equipment/example"
        className="mt-4 inline-block font-medium text-teal-800 underline underline-offset-4 hover:text-teal-950"
      >
        View example equipment
      </Link>
    </>
  )
}
