import { Component } from 'react';
import { Notice } from './Basics';

export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev) {
    // Başka sayfaya geçince hata ekranında kalma.
    if (this.state.failed && prev.path !== this.props.path) this.setState({ failed: false });
  }

  componentDidCatch(error) {
    console.error('Sayfa çizilemedi:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice
        title="Bu sayfa açılamadı"
        action={<button type="button" className="button" onClick={() => location.reload()}>Sayfayı yenile</button>}
      >
        Site güncellenmiş olabilir. Yenilemek genellikle çözer.
      </Notice>
    );
  }
}
