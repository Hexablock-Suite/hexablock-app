// The offer to continue of a game (MER-13, #578). `ApplyMove` asks it for the photo of the state
// before and after an accepted turn. It offers to continue when the answer turns from false to true.
// A registered game with such an offer implements it in layer 4. The interface names no variant.
export interface ContinueOffer<TSnapshot> {
  // True while the photo `photo` is past the point where the app offers to continue.
  isDueIn(photo: TSnapshot): boolean;
}
