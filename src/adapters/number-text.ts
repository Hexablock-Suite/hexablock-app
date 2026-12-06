// A whole number as the screens show it (#679): the thousands apart by a thin space, as the team
// prototype writes them, for example «8 192». A number below 1000 keeps its digits. The text holds
// no word, so it is the same in every language. The signs, the ribbons and the score sign of the
// game screen (#678) all write their numbers with it.
export function numberText(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
