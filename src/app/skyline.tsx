// The Neva embankment is drawn at water level y=158. Reuse the same
// silhouettes for their broken reflections in the river.
function Architecture({prefix}:{prefix:string}) {
  return <defs>
    <g id={prefix+'spire'} fill="white">
      <path d="M-19 151v-21l8-6v-14h3V94l5-7V73l3-56 3 56v14l5 7v16h3v14l8 6v21Z"/>
      <path d="M-5 86H5M-6 92H6M-9 96H9M-10 108H10M-12 112H12M-12 122H12M-16 128H16M-19 132H19M0 113v8M-6 113v8M6 113v8M0 74V48"/>
      <circle cy="102" r="4"/><path d="M-2 102h2v-3M0 19v-8l5 3-5 2"/>
    </g>
    <g id={prefix+'cupola'} fill="white">
      <path d="M0 0v12M-3 4H3M-4 18q0-12 8 0v8h-8ZM-12 38Q-12 27 0 25Q12 27 12 38Z"/>
      <path d="M-6 38Q-6 27 0 25Q6 27 6 38M-14 40h28M-10 41v19h20V41M-6 42v14M-2 42v14M2 42v14M6 42v14M-12 57h24"/>
    </g>
    <g id={prefix+'isaac'} fill="white">
      <use href={'#'+prefix+'cupola'} transform="translate(0 1) scale(.54)"/>
      <path d="M-36 62Q-35 33 0 30Q35 33 36 62Z"/>
      {[-30,-21,-11,0,11,21,30].map(x=>
        <path key={x} d={`M0 30Q${x} 33 ${x} 62`}/>)}
      <path d="M-39 62H39V66H-39ZM-34 66V99H34V66M-36 70H36M-37 94H37M-37 98H37"/>
      {[-31,-26,-20,-13,-5,3,11,18,24,29].map(x=>
        <path key={x} d={`M${x} 71v22h2V71Z`}/>)}
      <use href={'#'+prefix+'cupola'} x="-54" y="52"/><use href={'#'+prefix+'cupola'} x="54" y="52"/>
      <path d="M-71 150v-40h142v40ZM-72 114H72M-72 142H72M-72 147H72"/>
      {[-65,-55,-45,41,51,61].map(x=>
        <path key={x} d={`M${x} 137v-15a2 2 0 0 1 4 0v15Z`}/>)}
      <path d="M-40 115L0 96L40 115ZM-31 112L0 99L31 112ZM-38 115v4h76v-4M-38 144H38V149H-38Z"/>
      {[-34,-25,-16,-7,3,12,21,30].map(x=>
        <path key={x} d={`M${x} 119v25h4v-25Z`}/>)}
    </g>
    <g id={prefix+'trees'} fill="white">
      <path d="M-5 145Q-21 143-15 131Q-22 123-11 118Q-10 108-3 110Q2 99 10 112Q19 112 15 125Q26 140 5 145Z"/>
      <path d="M0 150v-29m0 14-7-8m7 13 10-13m-13-9 4-5m-14 25 3 2m18-22 3 4"/>
    </g>
    <g id={prefix+'facade'} fill="white">
      <path d="M0 151v-27h6v-4h14l10-6 10 6h14v4h6v27ZM0 126H60M0 137H60M19 150v-25l11-6 11 6v25"/>
      {[4,11,23,29,35,46,53].map(x=>
        <path key={x} d={`M${x} 129v5h2v-5Zm0 11v6h2v-6Z`}/>)}
    </g>
    <g id={prefix+'lamps'} fill="white">
      <path d="M-2 0l2-24L2 0ZM0-15q-6 0-6-6m6 6q6 0 6-6"/>
      {[-6,0,6].map(x=><path key={x} d={`M${x} ${x?-21:-24}l-2-5 2-2 2 2Z`}/>)}
    </g>
    <g id={prefix+'bank'} fill="white">
      <path d="M60 158v-19h16v19ZM66 138H210V158H199Q195 144 140 144Q85 144 78 158Z"/>
      <path d="M76 155Q94 141 140 141T200 155M61 133H210M61 136H210"/>
      {Array.from({length:29},(_,i)=><path key={i} d={`M${64+i*5} 133v5`}/>)}
      <path d="M198 158l2-14h20l3 14ZM197 138h25v6h-25ZM199 151h22M202 147h16"/>
      {[74,135,194].map(x=><use key={x} href={'#'+prefix+'lamps'} x={x} y="138"/>)}
      <g transform="translate(210 138) rotate(-60)">
        <path d="M0 0H82V5Q30 6 9 14H4ZM0-6H82V0M0-3H82"/>
        {Array.from({length:16},(_,i)=><path key={i} d={`M${2+i*5} -6v6`}/>)}
        <path d="M7 0V12L14 0L21 10L28 0L35 8L42 0L49 6L56 0L63 5L70 0L77 5"/>
        <use href={'#'+prefix+'lamps'} transform="translate(39 0) scale(.77)"/>
        <use href={'#'+prefix+'lamps'} transform="translate(79 0) scale(.77)"/>
      </g>
      <circle cx="210" cy="138" r="3"/>
    </g>
  </defs>
}

export function Skyline({prefix=''}:{prefix?:string}={}) {
  return <svg className="skyline" viewBox="0 0 900 194" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round">
    <Architecture prefix={prefix}/>
    <defs>
      <g id={prefix+'embankment'}>
        <use href={'#'+prefix+'spire'} transform="translate(88 35) scale(.74)"/>
        <use href={'#'+prefix+'spire'} transform="translate(318 68) scale(.55)"/>
        <use href={'#'+prefix+'spire'} transform="translate(494 63) scale(.58)"/>
        <use href={'#'+prefix+'isaac'} x="607"/>
        {[-18,42,102,162,735,795,855].map(x=><use key={x} href={'#'+prefix+'facade'} x={x}/>)}
        <g transform="translate(281 47) scale(.69)">
          {[0,60,120,180,240,300].map(x=><use key={x} href={'#'+prefix+'facade'} x={x}/>)}
        </g>
        <path fill="white" d="M0 149H900V158H0ZM0 153H900"/>
        {[5,36,149,181,450,515,535,676,709,741,801,883].map((x,i)=>{
          const scale=[.7,1,.65,.87,1.22][i%5]
          return <use key={x} href={'#'+prefix+'trees'} transform={`translate(${x} 149) scale(${scale}) translate(0 -150)`}/>
        })}
        <use href={'#'+prefix+'bank'}/><use href={'#'+prefix+'bank'} transform="translate(584 0) scale(-1 1)"/>
        <path d="M0 158H900M0 161H900"/>
      </g>
      <clipPath id={prefix+'ripples'}>
        {[164,168,173,179,187].map((y,i)=>
          <rect key={y} x={i*17} y={y} width={900-i*40} height={i<3?2.5:1.6}/>)}
      </clipPath>
    </defs>
    <use href={'#'+prefix+'embankment'}/>
    <g clipPath={'url(#'+prefix+'ripples)'} opacity=".5">
      <use href={'#'+prefix+'embankment'} transform="translate(0 204) scale(1 -.27)"/>
    </g>
    <path opacity=".6" d="M0 167h107m36 0h83m4 8h19m9-7h77m34 6h77m-14-6h136m74 2h117M18 178h96m52 3h47m72-1h78m151 3h89m27-6h81M70 186h30m245 3h77m140-1h49"/>
    <path d="M365 52q9-2 14 4q6-7 14-5M419 36q6-2 10 3q4-5 11-4M456 61q8-2 12 3q6-6 14-5"/>
  </svg>
}
