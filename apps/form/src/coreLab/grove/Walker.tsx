import { memo } from 'react';
import { type DimensionValue } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

export const Walker = memo(function Walker({ height, center, companion = false }: {
  height: number; center: DimensionValue; companion?: boolean;
}) {
  const width = height * 0.8;
  const ink = '#172F34';
  const skin = companion ? '#F5B073' : '#AD5133';
  const shirt = companion ? '#F4B92E' : '#F66339';
  const fold = companion ? '#CC7521' : '#C23829';
  const leg = companion ? '#70394B' : '#214855';
  return (
    <Svg width={width} height={height} viewBox="0 0 168 210"
      style={{ position: 'absolute', left: center, bottom: companion ? '27%' : '20%', marginLeft: -width / 2 }}>
      <Path fill="#9C763E" opacity={0.4} d="M6 201L58 197L46 195L141 195L160 199L119 201L125 203L70 204Z" />
      <Path fill={skin} d="M83 61Q90 73 102 93L126 107L137 107L143 112L142 115L135 113L139 118Q138 125 125 116L93 103Q77 93 69 72Z" />
      <Path fill="#FAEAC3" d="M31 157L41 165L23 185L12 177Z M116 163L129 160L135 185L122 187Z" />
      <Path fill={ink} d="M64 94L87 108L62 148L36 173L22 160L44 136Z M15 170Q22 180 27 178L25 186L37 197Q38 206 22 200L3 182Q3 176 15 170Z" />
      <Path fill={leg} d="M54 94Q44 113 66 125L99 143L115 179L140 173L119 129L85 94Z" />
      <Path fill={ink} d="M65 124L100 135L115 178L99 144Z M119 181Q125 184 134 180L140 187L156 191Q162 193 157 199L121 199Z" />
      <Path fill="#FFFAED" d="M4 178Q19 194 36 199L34 203L23 202L2 183Z M120 194L159 194L157 199L121 199Z M131 188L139 184L140 187L133 191Z" />
      <Path fill={shirt} d="M59 123Q83 134 108 132L131 175L127 177L104 136Z" />
      <Path fill={skin} d="M76 28L78 48L67 55L86 67L95 49L91 48L93 39Q99 42 101 37L102 31L106 30L102 23L101 14L82 11Z" />
      <Path fill="#773D2B" d="M76 31L94 38L92 44L78 38Z" />
      <Path fill={ink} d="M76 38Q65 30 70 18Q69 8 81 6Q93 1 102 11L105 18L95 17L91 25Q85 21 86 28L89 31L82 35Z" />
      {companion ? <Path fill={ink} d="M72 14Q53 10 58 29Q63 38 76 30Z" /> : (
        <G>
          <Path fill={ink} d="M73 18C56-3 48 28 22 16Q28 23 35 25L24 25Q40 42 57 27Q69 19 73 24Z" />
          <Path fill={shirt} d="M65 15L71 13L69 23L64 24Z" />
          <Path fill="#E5A838" d="M70 19Q87 12 104 16L113 17Q110 21 93 19L70 23Z" />
        </G>
      )}
      <Path fill={shirt} d="M64 43L78 40L89 48Q95 51 100 65L94 84L99 108Q79 102 37 109L48 99L34 100Q56 80 59 58Z" />
      <Path fill={fold} d="M57 67Q71 97 94 82L94 90L70 88L81 94L53 93L44 102L59 99L48 105L37 109L48 99L34 100Z" />
      <Path fill="#FFBC68" d="M78 42L94 57L104 68L98 71L94 64L89 55Z" />
      <Path fill={ink} d="M48 71L60 47Q81 38 87 57Q92 79 106 81L104 87Q85 83 81 60Q76 47 61 54L56 69Z" />
      <G transform="rotate(19 47 64)">
        <Path fill="#275F67" d="M30 29Q41 20 56 29L56 99Q46 108 30 99Z" />
        <Path fill="#6EB4B3" d="M31 32Q44 40 56 31L55 95L48 98L45 43L34 39Z" />
        <Path fill="#B8E6CE" d="M30 30C29 20 57 22 56 30C57 40 30 39 30 30Z" />
        <Path fill="#245162" d="M33 30Q43 22 54 29Q54 35 39 34Q36 28 48 30L40 31Q43 34 50 31Q48 26 33 30Z" />
        <Path fill={ink} d="M30 42Q42 49 56 42V48Q43 54 30 48Z M30 83Q42 89 56 83V89Q42 96 30 89Z" />
      </G>
      <Path fill={skin} d="M66 58L58 83Q58 94 67 91L96 73L102 72Q109 66 102 61L98 63L98 58L93 60L91 68L73 75L78 61Z" />
      <Path fill={shirt} d="M57 70Q61 45 75 50Q84 52 80 73L71 70L60 73Z" />
      <Path fill={fold} d="M56 71L70 66L81 70L80 74L70 71L57 75Z" />
      <Path fill="#FFCF63" d="M84 69L90 66L94 75L90 78Z" />
    </Svg>
  );
});
