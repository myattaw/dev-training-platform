import type { TrackSource } from '@pracstack/content-model';
import {
  boxModelQuestions,
  cascadeQuestions,
  flexboxQuestions,
  formStylingQuestions,
  gridQuestions,
  overflowQuestions,
  positioningQuestions,
  responsiveQuestions,
  selectorsQuestions,
} from './questions';
import {
  boxModelAdvanced,
  cascadeAdvanced,
  flexboxAdvanced,
  formStylingAdvanced,
  gridAdvanced,
  overflowAdvanced,
  positioningAdvanced,
  responsiveAdvanced,
  selectorsAdvanced,
} from './advanced';

/**
 * CSS layout foundations for application development, a prerequisite for the
 * Angular track: selectors and the cascade, the box model, flexbox, grid,
 * responsive layouts, positioning, overflow and accessible form styling (not
 * visual design). Questions are concept, select-all and scenario questions
 * (nothing is executed); answer keys follow the CSS specifications as current
 * browsers implement them.
 */
export const cssTrack: TrackSource = {
  id: 'css',
  name: 'CSS',
  category: 'frameworks',
  description:
    'Lay out application screens with confidence: selectors and the cascade, the box model, flexbox, grid, responsive layouts, positioning, overflow and form styling.',
  topics: [
    {
      id: 'css-selectors-cascade',
      name: 'Selectors and the cascade',
      description: 'Which elements a rule targets, and which rule wins.',
      skills: [
        {
          id: 'css-selectors',
          name: 'Selectors and combinators',
          description:
            'Type, class, id and attribute selectors, combinators, structural pseudo-classes, `:not()`, `:has()` and pseudo-elements.',
          questions: [...selectorsQuestions, ...selectorsAdvanced],
        },
        {
          id: 'css-cascade',
          prerequisites: ['css-selectors'],
          name: 'Specificity and the cascade',
          description:
            'Order, specificity, inline styles, `!important`, inheritance, `:is()`/`:where()` and cascade layers.',
          questions: [...cascadeQuestions, ...cascadeAdvanced],
        },
      ],
    },
    {
      id: 'css-boxes',
      name: 'Boxes and positioning',
      description:
        'How big a box is, where it goes, and what happens to content that does not fit.',
      skills: [
        {
          id: 'css-box-model',
          prerequisites: ['css-selectors'],
          name: 'The box model',
          description:
            'Content, padding, border and margin, `box-sizing`, margin collapsing, inline versus block boxes and percentages.',
          questions: [...boxModelQuestions, ...boxModelAdvanced],
        },
        {
          id: 'css-positioning',
          prerequisites: ['css-box-model'],
          name: 'Positioning',
          description:
            '`static`, `relative`, `absolute`, `fixed` and `sticky`, containing blocks, `z-index` and stacking contexts.',
          questions: [...positioningQuestions, ...positioningAdvanced],
        },
      ],
    },
    {
      id: 'css-layout',
      name: 'Layout',
      description: 'Arrange components in rows, columns and grids that adapt to the screen.',
      skills: [
        {
          id: 'css-flexbox',
          prerequisites: ['css-box-model'],
          name: 'Flexbox',
          description:
            'Main and cross axes, alignment, `gap`, the `flex` shorthand, how items grow and shrink, and wrapping.',
          questions: [...flexboxQuestions, ...flexboxAdvanced],
        },
        {
          id: 'css-grid',
          prerequisites: ['css-box-model'],
          name: 'Grid',
          description:
            'Tracks and the `fr` unit, line-based placement, named areas, auto-placement and implicit tracks.',
          questions: [...gridQuestions, ...gridAdvanced],
        },
        {
          id: 'css-responsive',
          prerequisites: ['css-flexbox', 'css-grid'],
          name: 'Responsive layouts',
          description:
            'Relative units, mobile-first media queries, `auto-fit` with `minmax()`, fluid images and container queries.',
          questions: [...responsiveQuestions, ...responsiveAdvanced],
        },
        {
          id: 'css-overflow',
          prerequisites: ['css-flexbox', 'css-grid'],
          name: 'Overflow',
          description:
            '`overflow` values, scroll containers, `text-overflow: ellipsis`, and `min-width: 0` for flex and grid items.',
          questions: [...overflowQuestions, ...overflowAdvanced],
        },
      ],
    },
    {
      id: 'css-forms',
      name: 'Form styling',
      description: 'Style form controls and their states without hurting accessibility.',
      skills: [
        {
          id: 'css-form-styling',
          prerequisites: ['css-cascade'],
          name: 'Form styling',
          description:
            'Focus styles with `:focus-visible`, validity states with `:invalid` and `:user-invalid`, and native control styling.',
          questions: [...formStylingQuestions, ...formStylingAdvanced],
        },
      ],
    },
  ],
};
