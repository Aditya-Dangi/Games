export interface WordGroup {
  title: string;
  words: readonly [string, string, string, string];
}

/** Four groups each, from the easiest to the sneakiest. */
export const PUZZLES: readonly (readonly [WordGroup, WordGroup, WordGroup, WordGroup])[] = [
  [
    { title: 'Things on a cricket field', words: ['Bat', 'Ball', 'Stump', 'Crease'] },
    { title: 'Animals that come out at night', words: ['Owl', 'Moth', 'Badger', 'Hedgehog'] },
    { title: 'To puzzle someone', words: ['Baffle', 'Perplex', 'Confuse', 'Mystify'] },
    { title: '___ room', words: ['Mush', 'Bath', 'Class', 'Show'] },
  ],
  [
    { title: 'Planets', words: ['Mars', 'Venus', 'Saturn', 'Neptune'] },
    { title: 'Kinds of chocolate', words: ['Dark', 'Milk', 'White', 'Ruby'] },
    { title: 'Metals', words: ['Iron', 'Tin', 'Lead', 'Copper'] },
    { title: '___ light', words: ['Moon', 'Flash', 'High', 'Spot'] },
  ],
  [
    { title: 'Breads', words: ['Naan', 'Pita', 'Bagel', 'Baguette'] },
    { title: 'Parts of a shoe', words: ['Sole', 'Tongue', 'Heel', 'Lace'] },
    { title: 'Fish', words: ['Perch', 'Bass', 'Pike', 'Skate'] },
    { title: 'Anagrams of each other', words: ['Stale', 'Least', 'Steal', 'Tales'] },
  ],
  [
    { title: 'Shades of blue', words: ['Navy', 'Teal', 'Royal', 'Sky'] },
    { title: 'Birds', words: ['Robin', 'Crane', 'Finch', 'Swift'] },
    { title: 'Programming languages', words: ['Python', 'Ruby', 'Java', 'Rust'] },
    { title: '___ fall', words: ['Water', 'Rain', 'Night', 'Down'] },
  ],
  [
    { title: 'Kitchen tools', words: ['Whisk', 'Ladle', 'Grater', 'Peeler'] },
    { title: 'Card games', words: ['Bridge', 'Rummy', 'Poker', 'Snap'] },
    { title: 'Parts of a guitar', words: ['Neck', 'Fret', 'String', 'Body'] },
    { title: 'Hidden numbers', words: ['Often', 'Bone', 'Weight', 'Canine'] },
  ],
  [
    { title: 'Spices', words: ['Cumin', 'Clove', 'Cardamom', 'Turmeric'] },
    { title: 'Units of time', words: ['Second', 'Minute', 'Decade', 'Century'] },
    { title: 'Very small', words: ['Tiny', 'Micro', 'Mini', 'Little'] },
    { title: '___ stone', words: ['Lime', 'Key', 'Mile', 'Brim'] },
  ],
  [
    { title: 'Dances', words: ['Salsa', 'Tango', 'Waltz', 'Bhangra'] },
    { title: 'Dips', words: ['Hummus', 'Pesto', 'Guacamole', 'Raita'] },
    { title: 'Radio alphabet', words: ['Bravo', 'Echo', 'Delta', 'Oscar'] },
    { title: 'Words of praise', words: ['Superb', 'Splendid', 'Stellar', 'Terrific'] },
  ],
  [
    { title: 'Things with keys', words: ['Piano', 'Map', 'Laptop', 'Caretaker'] },
    { title: 'Things with teeth', words: ['Comb', 'Saw', 'Zip', 'Shark'] },
    { title: 'Things with rings', words: ['Tree', 'Saturn', 'Boxer', 'Circus'] },
    { title: 'Things with needles', words: ['Cactus', 'Compass', 'Doctor', 'Pine'] },
  ],
  [
    { title: 'Fast food', words: ['Burger', 'Fries', 'Pizza', 'Nuggets'] },
    { title: 'Rivers', words: ['Ganges', 'Nile', 'Amazon', 'Thames'] },
    { title: 'Tech companies', words: ['Apple', 'Oracle', 'Intel', 'Meta'] },
    { title: '___ board', words: ['Key', 'Card', 'Skate', 'Surf'] },
  ],
  [
    { title: 'Weather', words: ['Hail', 'Sleet', 'Drizzle', 'Mist'] },
    { title: 'Ways to walk', words: ['Stroll', 'March', 'Stride', 'Amble'] },
    { title: 'Sounds a phone makes', words: ['Ring', 'Buzz', 'Ping', 'Chime'] },
    { title: 'Days and months, cut short', words: ['Sun', 'Mar', 'Sat', 'Jan'] },
  ],
  [
    { title: 'Gemstones', words: ['Opal', 'Topaz', 'Garnet', 'Amber'] },
    { title: 'Traffic', words: ['Signal', 'Lane', 'Junction', 'Roundabout'] },
    { title: 'Tie up', words: ['Bind', 'Knot', 'Fasten', 'Secure'] },
    { title: 'Same word backwards', words: ['Level', 'Radar', 'Kayak', 'Civic'] },
  ],
  [
    { title: 'Seen at the beach', words: ['Sand', 'Shell', 'Wave', 'Towel'] },
    { title: 'Greetings', words: ['Hello', 'Namaste', 'Ciao', 'Hola'] },
    { title: 'Chess pieces', words: ['Rook', 'Bishop', 'Knight', 'Pawn'] },
    { title: '___ ring', words: ['Ear', 'Key', 'Wedding', 'Boxing'] },
  ],
];
