/** The selectable vehicle registration printed on customer and reviewer tickets. */
export function RegistrationPlate({ number }: { number: string }) {
  return <span className="registration-plate">{number}</span>
}
