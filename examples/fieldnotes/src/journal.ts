import { Schema, Struct } from "effect"

const Draft = Schema.Struct({
  title: Schema.String,
  date: Schema.String,
  place: Schema.String,
  note: Schema.String,
})
export const DraftField = Schema.Literals(Struct.keys(Draft.fields))

const Entry = Schema.Struct({
  ...Draft.fields,
  id: Schema.Number,
  detail: Schema.String,
  saved: Schema.Boolean,
})
export type Entry = typeof Entry.Type

export const Journal = Schema.Struct({
  entries: Schema.Array(Entry),
  query: Schema.String,
  savedOnly: Schema.Boolean,
  open: Schema.NullOr(Schema.Union([Schema.Number, Schema.Literal("new")])),
  draft: Draft,
  invalid: Schema.Array(DraftField),
})
export type Journal = typeof Journal.Type

export const journal: Journal = {
  query: "",
  savedOnly: false,
  open: null,
  draft: { title: "", date: "", place: "", note: "" },
  invalid: [],
  entries: [
    {
      id: 6,
      date: "2026-08-21",
      place: "Maple Pass",
      title: "The last lupines",
      note: "A few blue spires still standing in the lee of a boulder. The rest have gone to seed.",
      detail:
        "I shook one of the dry pods into my palm. Six seeds, each the size of a freckle. A gust sent them all back into the scree.",
      saved: true,
    },
    {
      id: 5,
      date: "2026-08-18",
      place: "Diablo Lake",
      title: "Still water, early light",
      note: "At six, the whole ridge lay upside down in the lake. Then a merganser cut it in two.",
      detail:
        "She had three young in tow. I followed the four silver wakes until they disappeared into the shadow of the west bank.",
      saved: false,
    },
    {
      id: 4,
      date: "2026-08-12",
      place: "Cascade Pass",
      title: "Pika country",
      note: "From the talus, a sharp whistle. Then two round ears and a mouthful of grass.",
      detail:
        "Three trips to the same dark crevice in as many minutes. A little pile of cut stems lay drying on a warm, flat stone.",
      saved: false,
    },
    {
      id: 3,
      date: "2026-07-30",
      place: "Rainy Lake",
      title: "A forest of cups",
      note: "Kneeling to retie a boot, I found a stand of tiny green goblets on a rotting log.",
      detail:
        "The largest cup held a drop of rain. Through the hand lens, its rim looked dusted in flour. I sketched it beside a pine needle for scale.",
      saved: true,
    },
    {
      id: 2,
      date: "2026-07-16",
      place: "Thunder Creek",
      title: "Dippers at dusk",
      note: "From the bridge I counted eight little bows before the bird walked straight into the current.",
      detail:
        "It surfaced a few feet upstream and flew under the roots of a cedar. The sound of the creek swallowed its song.",
      saved: false,
    },
    {
      id: 1,
      date: "2026-06-27",
      place: "Cutthroat Pass",
      title: "The pink snowline",
      note: "Near the saddle, a wash of pale rose across the last snow. The color was strongest at the melting edge.",
      detail:
        "I marked the patch on my map beside two cairns. On the way down, the low sun turned the whole slope the same shade.",
      saved: false,
    },
  ],
}
