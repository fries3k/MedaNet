const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'm5 5 14 14M19 5 5 19',
  person: 'M16 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
}

export default function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}
