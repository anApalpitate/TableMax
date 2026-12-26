import { Component, type ReactNode, type RefObject } from 'react';

/** Slots contain authorized views and callbacks; layouts never own game decisions. */
export interface PlayerDecisionLayoutProps {
  context: ReactNode;
  field: ReactNode;
  actions: ReactNode;
}

abstract class PlayerDecisionLayout extends Component<PlayerDecisionLayoutProps> {
  abstract render(): ReactNode;
}

/** Touch flow keeps sources, field and confirmation in one vertical sequence. */
export class PortraitDecisionLayout extends PlayerDecisionLayout {
  render() {
    const { context, field, actions } = this.props;
    return (
      <>
        {context}
        {field}
        {actions}
      </>
    );
  }
}

/** Desktop gives the field and the complete decision their own persistent areas. */
export class LandscapeDecisionLayout extends PlayerDecisionLayout {
  render() {
    const { context, field, actions } = this.props;
    return (
      <>
        <div className="player-field">{field}</div>
        <aside
          className="player-decision-workbench"
          aria-label="当前行动工作台"
        >
          <div className="workbench-context">{context}</div>
          <div className="workbench-actions">{actions}</div>
        </aside>
      </>
    );
  }
}

type Props = PlayerDecisionLayoutProps & {
  landscape: boolean;
  root: RefObject<HTMLDivElement | null>;
  lastFocus: RefObject<HTMLElement | null>;
};

// Capture focus before React replaces a layout. This component belongs to a
// keyed decision. A different owner or decision never inherits its snapshot.
export class DecisionFrame extends Component<Props> {
  getSnapshotBeforeUpdate(previous: Props) {
    const node = this.props.root.current;
    if (!node) return null;
    const doc = node.ownerDocument;
    const focus =
      doc.activeElement === doc.body
        ? this.props.lastFocus.current
        : doc.activeElement;
    if (!focus || !node.contains(focus)) return null;
    const study = focus.getAttribute('data-study-slot');
    // A compact landscape table retains the layout but hides the secondary
    // position grid. Keep keyboard focus on the corresponding real slot.
    if (
      previous.landscape === this.props.landscape &&
      (study === null || focus.getClientRects().length)
    )
      return null;
    if (study !== null && /^\d+$/.test(study))
      return 'button.card-slot:nth-child(' + (Number(study) + 1) + ')';
    const slot = focus.getAttribute('data-slot');
    if (slot) return 'button[data-slot="' + CSS.escape(slot) + '"]';
    return (
      [
        '.confirm-action',
        '.cancel-selection',
        '.close-peek-action',
        '.target-tabs [aria-pressed="true"]',
      ].find((selector) => focus.matches(selector)) ?? null
    );
  }
  componentDidUpdate(
    _previous: Props,
    _state: unknown,
    selector: string | null,
  ) {
    const node = this.props.root.current;
    if (
      !selector ||
      !node ||
      node.ownerDocument.activeElement !== node.ownerDocument.body
    )
      return;
    const control = node.querySelector<HTMLButtonElement>(selector);
    if (
      !control ||
      control.disabled ||
      !control.getClientRects().length ||
      control.closest('[inert]')
    )
      return;
    control.focus({ preventScroll: true });
    control.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    });
  }
  render() {
    const { landscape, context, field, actions } = this.props;
    const Layout = landscape ? LandscapeDecisionLayout : PortraitDecisionLayout;
    return <Layout context={context} field={field} actions={actions} />;
  }
}
