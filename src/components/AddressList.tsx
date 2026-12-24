import type { CustomerAddress } from '../staffApi'

interface AddressListProps {
  title: string
  addresses: CustomerAddress[]
  empty: string
}

export function AddressList({ title, addresses, empty }: AddressListProps) {
  return (
    <section className="admin-panel" aria-label={title}>
      <h2>{title}</h2>
      {addresses.length === 0 && <p className="muted">{empty}</p>}
      {addresses.map((address) => (
        <address key={Object.values(address).join('|')}>
          <strong>{address.name}</strong>
          <span>{address.line}</span>
          <span>{address.city} {address.pincode}, {address.state}</span>
          <span>{address.phone}</span>
        </address>
      ))}
    </section>
  )
}
