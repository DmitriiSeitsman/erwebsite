import {renderToStaticMarkup} from 'react-dom/server'
import {Mark} from '../src/app/art'
import {Skyline} from '../src/app/skyline'
export const art=renderToStaticMarkup(<><Mark/><Skyline/><div className="russia" role="img" aria-label="Флаг России"/></>)
