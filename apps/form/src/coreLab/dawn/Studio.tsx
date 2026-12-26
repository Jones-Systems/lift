import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

// The room is built in paper layers, with a key light from the upper left.
// The window frame and the bands of light on the floor share a vanishing point.
export function WindowLight() {
  return <G><WindowSky /><WindowSun /><WindowHills /><Curtain /></G>;
}

// The same layers one by one, for a scene that moves them.
export function WindowSky() {
  return (
    <G>
      <Path fill="#F8E8C9" d="M36 232C47 177 18 107 66 52C100 13 151 28 185 18C241 1 315 7 338 77C352 120 331 151 361 196L370 239Z" />
      <Path fill="#FFF4D9" d="M49 231C62 161 21 106 75 52C110 17 158 42 200 27C254 8 300 15 323 61C349 114 307 167 351 232Z" />
      <Path fill="#EACDA3" d="M70 233L69 129C69 62 118 21 184 21C250 21 298 62 299 132L300 233Z" />
      <Path fill="#FFFEF8" d="M63 231L62 127C62 58 113 16 178 16C247 16 293 63 293 127L293 232Z" />
      <Path fill="#ACDAD8" d="M73 222L72 127C71 68 118 27 178 27C239 27 282 69 282 127L282 222Z" />
      <Path fill="#D3EEEA" d="M82 222L81 128C79 75 124 33 181 33C236 33 279 75 282 127L282 222Z" />
    </G>
  );
}

export function WindowSun() {
  return (
    <G>
      <Circle cx={151} cy={113} r={68} fill="#FBEAB7" />
      <Circle cx={148} cy={109} r={63} fill="#FFD266" />
      <Path fill="#FFBB48" d="M87 124Q143 136 210 102C215 151 154 193 110 159Q91 145 87 124Z" />
    </G>
  );
}

export function WindowHills() {
  return (
    <G>
      <Path fill="#FFF7DF" d="M73 150Q84 143 104 148C130 154 158 137 176 142C199 148 212 130 236 139L282 154V222H74Z" />
      <Path fill="#FFDFAC" d="M74 186C117 197 126 162 165 164C212 166 237 169 282 144V222H74Z" />
      <Path fill="#F7BE91" d="M74 196Q100 181 124 190T197 197Q240 163 282 175V223H74Z" />
      <Path fill="#FFFDF2" d="M97 54L104 48L107 226H99ZM242 45L249 53L251 226H243ZM73 126L282 123V130L73 133Z" />
      <Path fill="#FFFDF5" d="M53 219L301 217L308 225L54 229Z" />
      <Path fill="#E2BA84" d="M54 229L308 225L302 230L55 235Z" />
    </G>
  );
}

export function Curtain() {
  return (
    <G>
      <Path fill="#FFEAB9" d="M279 41C321 116 264 164 289 229Q311 244 349 226C316 161 365 89 308 45Z" />
      <Path fill="#F8CC87" d="M288 42C347 118 278 169 308 237L330 233C296 169 365 93 288 42Z" />
      <Path fill="#FFF8DE" d="M302 45C354 97 319 153 322 179C322 143 365 94 302 45Z" />
    </G>
  );
}

export function StudioFloor() {
  return (
    <G>
      <Path fill="#F8E9D2" d="M6 248C19 227 66 231 113 230L280 225C342 222 398 227 399 260C399 296 184 315 72 301Q-11 290 6 248Z" />
      <Path fill="#FFFAE8" d="M72 234L106 233L216 306L132 305ZM121 233L238 229L375 279Q346 298 240 305ZM252 229L282 228L397 260L393 270Z" />
      <Path fill="#EECFA8" d="M4 264L85 262L70 265ZM319 245L384 241L371 244ZM314 292L355 286L347 290Z" />
    </G>
  );
}

export function Mat() {
  return (
    <G>
      <Path fill="#C0B99C" opacity={0.55} d="M33 280Q30 271 81 264L326 252L392 283Q394 296 361 298L108 306Z" />
      <Path fill="#397D80" d="M25 273Q23 278 30 280L103 300Q110 302 124 301L362 290Q376 289 374 277L345 256Z" />
      <Path fill="#9BD6D9" d="M30 270L275 245C292 243 302 245 314 250L375 274Q377 284 364 284L122 296Q108 297 99 294L28 276Q21 273 30 270Z" />
      <Path fill="#C7EBEA" d="M32 270L278 246Q291 244 300 247L359 271Q365 274 352 276L108 291Z" />
      <Path fill="#E0F6F3" d="M109 263L160 258L219 283L154 287ZM278 246L297 247L351 269L342 270Z" />
      <Path d="M43 272L280 249Q289 248 298 251L352 273L109 288Z" fill="none" stroke="#78BABB" strokeWidth={1.3} />
      <Path d="M69 272L121 285M76 271L130 284M84 270L139 284M91 270L147 283M256 252L306 275M264 252L316 275M272 251L325 274"
        fill="none" stroke="#8BC7C7" strokeWidth={1.8} />
      <Path fill="#6BB3B7" d="M314 250Q321 254 321 261L358 279Q374 285 378 270L371 264L336 245Z" />
      <Path fill="#DDF5F4" d="M308 249Q322 252 322 262L362 279Q366 264 377 268L338 248Q326 242 308 249Z" />
      <Path fill="#4C9194" d="M362 279C361 287 377 284 379 275C381 259 364 266 362 279Z" />
      <Path fill="none" stroke="#AEE0DF" strokeWidth={2.2} strokeLinecap="round" d="M362 279C366 285 378 278 376 272C375 267 366 274 369 277Q371 278 372 275" />
      <Path fill="#EDF9F5" d="M99 294L216 290L107 297Z" />
    </G>
  );
}

function RubberPlant() {
  return <G><PlantShadow /><PlantLeaves /><PlantPot /></G>;
}

export function PlantShadow() {
  return <Ellipse cx={42} cy={251} rx={38} ry={5} fill="#E1BF95" />;
}

export function PlantLeaves() {
  return (
    <G>
      <Path d="M42 225Q37 167 26 139M39 217Q39 162 72 144M42 224L11 177M42 219Q50 190 74 183" stroke="#306959" strokeWidth={3} fill="none" />
      <Path fill="#589376" d="M36 172C37 151 7 156 14 112C49 128 34 151 36 172Z" />
      <Path fill="#2C695A" d="M36 172C34 155 7 153 14 112Q28 155 36 172Z" />
      <Path fill="#277766" d="M44 181C40 146 54 133 82 127C81 159 61 158 44 181Z" />
      <Path fill="#82AE78" d="M44 181C40 146 54 133 82 127Q52 149 44 181Z" />
      <Path fill="#357465" d="M31 206C27 185 2 212 1 161Q26 161 31 206Z" />
      <Path fill="#6F9F7D" d="M31 206L1 161Q27 164 31 206Z" />
      <Path fill="#4D967D" d="M45 211Q58 165 92 178Q81 205 45 211Z" />
      <Path fill="#216052" d="M45 211Q70 188 92 178Q80 206 45 211Z" />
    </G>
  );
}

export function PlantPot() {
  return (
    <G>
      <Path fill="#D07D59" d="M12 210L69 207L61 247Q40 256 22 249Z" />
      <Path fill="#F7AE79" d="M12 210L44 209L44 251L22 249Z" />
      <Path fill="#FBD3A4" d="M12 210L69 207L66 218Q41 222 14 219Z" />
      <Path fill="#A45E47" d="M12 210Q42 204 69 207Q54 214 12 210Z" />
      <Path d="M22 226L25 242M28 226L31 244M34 226L36 245" stroke="#FFDBB1" strokeWidth={2} />
    </G>
  );
}

function Weight() {
  return (
    <G>
      <Path fill="#93BAB8" d="M10 9H64V19H10Z" />
      <Path fill="#E2F1EA" d="M21 10H57V13H21Z" />
      {[0, 48].map(x => (
        <G key={x} transform={`translate(${x} 0)`}>
          <Path fill="#173F46" d="M6 0L21 1L27 8L26 22L19 29H5L0 22V8Z" />
          <Path fill="#416B76" d="M6 0H19L27 8L14 9L9 4L0 8Z" />
          <Path fill="#315663" d="M6 0L13 1L18 9L17 22L12 29H5L0 22V8Z" />
          <Path fill="#183F45" d="M5 11L10 8L14 12L13 18L7 20L4 16Z" />
        </G>
      ))}
    </G>
  );
}

export function Equipment() {
  return (
    <G>
      <Ellipse cx={349} cy={247} rx={46} ry={7} fill="#D9B68D" />
      <Path fill="#35786F" d="M352 191H368L369 200Q377 206 376 213L375 241Q367 246 346 243L345 212Q345 204 351 201Z" />
      <Path fill="#69AFA0" d="M351 202H364L366 244L346 243L345 212Q345 205 351 202Z" />
      <Rect x={350} y={185} width={20} height={12} rx={3} fill="#173E3D" />
      <Path d="M355 188V181Q355 176 360 176H364Q368 176 367 187" fill="none" stroke="#173E3D" strokeWidth={3} />
      <Path d="M350 211V229" stroke="#C1E5CF" strokeWidth={3} strokeLinecap="round" />
      <G transform="translate(306 223) rotate(-5) scale(.84)"><Weight /></G>
      <G transform="translate(324 232) rotate(5) scale(.84)"><Weight /></G>
    </G>
  );
}

export function StudioProps() {
  return (
    <G>
      <RubberPlant />
      <Equipment />
    </G>
  );
}
