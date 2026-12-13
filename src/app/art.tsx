export function Mark() {
  return <svg className="mark" viewBox="0 0 64 64" fill="none" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M16 28C9 12 26 7 36 21C51 11 61 29 44 41L37 46"/>
    <path d="M9 49Q8 44 12 37C10 33 15 26 21 27Q25 23 32 28L38 27L42 30L47 32L45 36L40 36Q35 40 33 41L37 47L33 48L27 42L26 48H22L21 41L18 39L14 44L14 49Z"/>
    <path d="M28 42L30 37M21 41L23 38M40 32h.2"/>
  </svg>
}

export function Ribbon() {
  return <svg className="ribbon" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden>
    <path fill="#fff" d="M0 168H410C690 168 890 139 1080 80S1330 10 1440 7V170H0Z"/>
    <path fill="#0756d9" d="M465 167C740 151 866 170 1100 102S1350 41 1440 42V140Q1190 116 1020 152Z"/>
    <path fill="#f3223b" d="M451 168C741 153 864 187 1110 126S1340 74 1440 79V154L800 170Z"/>
    <path fill="white" d="M0 166C680 166 933 184 1120 149S1330 107 1440 117V170H0Z"/>
  </svg>
}

export function Skyline(){
  return <svg className="skyline" viewBox="0 0 710 118" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden>
    <defs>
      <g id="house"><path d="M0 103V76H9V72L24 65L40 72V76H48V103M0 80H48M0 91H48M0 100H48M10 73H39"/>
        {[5,12,19,26,33,40].map(x=><path key={x} d={`M${x} 83v5h2v-5z m0 10v5h2v-5z`}/>)}
      </g>
      <g id="spire"><path d="M0 103V74H4V55H7L12 3L17 55H20V74H24V103M3 71H21M6 57H18M1 78H23M8 102V89Q12 82 16 89V102"/><circle cx="12" cy="64" r="3"/></g>
      {/* One bank and raised leaf, reflected across the navigation channel. */}
      <g id="palace-bank" strokeLinecap="round">
        <path d="M531 85H574M531 88H566M531 98Q547 83 566 98M531 81H565"/>
        {[535,541,547,553,559,565].map(x=>
          <path key={x} strokeWidth=".85" d={`M${x} 81v4`}/>
        )}
        <path d="M564 103L566 91H580L582 103ZM565 91V86H581V91ZM567 96H579M572 96V103"/>
        <circle cx="574" cy="85" r="2" fill="white"/>
        <g transform="translate(574 85) rotate(-69)">
          <path d="M0 0H46V3Q25 3 6 8H2ZM1 -4H46V0"/>
          {[3,9,15,21,27,33,39,45].map(x=>
            <path key={x} strokeWidth=".85" d={`M${x} -4V0`}/>
          )}
          <path strokeWidth=".9" d="M8 0L13 6L18 0L23 4.7L28 0L33 3.5L38 0"/>
        </g>
        {[542,562].map(x=><g key={x} transform={`translate(${x} 85)`}>
          <path d="M0 0V-15M-3 -15Q0 -11 3 -15"/>
          <circle cx="-3" cy="-17" r="1.5"/><circle cx="3" cy="-17" r="1.5"/>
        </g>)}
      </g>
    </defs>
    {[0,48,96,267,315,363,411,483].map(x=><use key={x} href="#house" x={x}/>)}
    <use href="#spire" x="459"/>
    <path d="M144 103V72H160V65H174V44H170Q169 27 195 16V9H201V16Q227 26 226 44H222V65H236V72H267V103M198 9V0M195 4H201M178 44Q179 23 198 16Q217 24 218 44M189 44Q190 25 198 16Q207 25 207 44M170 44H226M172 48H224M172 62H224M159 75L198 61L237 75ZM158 78H238M156 99H240M144 83H160M236 83H267"/>
    {Array.from({length:8},(_,i)=><path key={i} d={`M${177+i*5.5} 49v12h2V49zM${163+i*9.5} 78v21h3V78z`}/>)}
    <use href="#palace-bank"/>
    <use href="#palace-bank" transform="translate(1240 0) scale(-1 1)"/>
    <path d="M709 81V103H0M0 108H572M180 113H493M585 108H609M633 108H692M601 112H646"/>
  </svg>
}
