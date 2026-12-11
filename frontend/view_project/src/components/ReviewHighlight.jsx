import { sentimentSegments } from '../utils/sentimentHighlights'
import './ReviewHighlight.css'

export default function ReviewHighlight({ text = '', highlights = [] }) {
  return <span className="fv-review-highlight">{sentimentSegments(text, highlights).map((segment,index) => segment.polarity
    ? <mark key={index} className={`fv-sentiment-${segment.polarity}`}>{segment.text}</mark>
    : <span key={index}>{segment.text}</span>)}</span>
}
