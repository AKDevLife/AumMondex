import { Component, type ReactNode } from 'react';
import { Button } from './Button';
import { EmptyState } from './States';

/** Catches render errors in one page so the header/navigation keep working. Reset by changing `key`. */
export class ErrorBoundary extends Component<{ children: ReactNode; onHome: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section aria-labelledby="err-title">
        <h1 id="err-title" className="sr-only">เกิดข้อผิดพลาด</h1>
        <EmptyState icon="⚠️" title="เกิดข้อผิดพลาด แสดงหน้านี้ไม่ได้" action={<Button icon="home" onClick={this.props.onHome}>กลับหน้าแรก</Button>} />
      </section>
    );
  }
}
