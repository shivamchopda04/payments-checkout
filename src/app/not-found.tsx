import Link from "next/link";
export default function NotFound() {
  return <div className="card state"><h2>Not found</h2><Link className="btn" href="/">Go home</Link></div>;
}
