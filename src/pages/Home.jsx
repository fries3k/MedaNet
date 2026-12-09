import { Link } from 'react-router'

export default function Home() {
  return (
    <>
      <section className="rounded-xl border border-teal-100 bg-white p-6 sm:p-10">
        <h1>MedaNet</h1>
        <p className="mt-3 max-w-xl leading-relaxed text-teal-900">
          MedaNet helps families and caregivers in Bosnia and Herzegovina find
          medical equipment through local lending partners.
        </p>
        <Link
          to="/equipment"
          className="mt-5 inline-flex rounded-md bg-[#ffae9b] px-4 py-2.5 font-semibold hover:bg-[#ff9d87]"
        >
          Browse equipment
        </Link>
      </section>
      <h2 className="mt-8">How borrowing works</h2>
    </>
  )
}
