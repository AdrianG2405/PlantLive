import { Link } from "react-router-dom";
import { articleDate } from "../data/blogArticles";

export const Byline = ({ updated }) => updated ? <p className="blog-byline">Por PlantLive · Actualizado el <time dateTime={updated}>{articleDate(updated)}</time></p> : null;

export const QuickAnswer = ({ answer }) => answer ? <section className="blog-answer"><h2>Respuesta rápida</h2><p>{answer}</p></section> : null;

export const DataTable = ({ table }) => table ? <section className="blog-table"><h2>{table.title}</h2><table>
  <thead><tr>{table.headers.map((header) => <th scope="col" key={header}>{header}</th>)}</tr></thead>
  <tbody>{table.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td data-label={table.headers[index]} key={table.headers[index]}>{cell.to ? <Link to={cell.to}>{cell.label}</Link> : cell}</td>)}</tr>)}</tbody>
</table></section> : null;

export const Sections = ({ sections = [] }) => sections.map(([title, ...paragraphs], index) => <section className="blog-content-section" key={title}><span>{String(index + 1).padStart(2, "0")}</span><div><h2>{title}</h2>{paragraphs.map((text) => <p key={text}>{text}</p>)}</div></section>);

export const Sources = ({ sources }) => sources ? <section className="blog-sources"><h2>Fuentes consultadas</h2><ul>{sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{label}</a> (en inglés)</li>)}</ul></section> : null;
