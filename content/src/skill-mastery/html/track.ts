import type { TrackSource } from '@pracstack/content-model';
import {
  accessibilityQuestions,
  documentStructureQuestions,
  formsQuestions,
  labelsQuestions,
  semanticElementsQuestions,
  tablesQuestions,
} from './questions';
import {
  accessibilityAdvanced,
  documentStructureAdvanced,
  formsAdvanced,
  semanticElementsAdvanced,
  tablesAdvanced,
} from './advanced';

/**
 * HTML foundations for web development, a prerequisite for the Angular track:
 * document structure, semantic elements, forms, labels, tables and the
 * accessibility basics every component template needs. Questions are concept,
 * select-all and scenario questions (nothing is executed); answer keys follow
 * the HTML Living Standard and HTML-AAM as current browsers implement them.
 */
export const htmlTrack: TrackSource = {
  id: 'html',
  name: 'HTML',
  category: 'frameworks',
  description:
    'Write meaningful, accessible markup: document structure, semantic elements, forms and labels, tables and accessibility basics.',
  topics: [
    {
      id: 'html-documents',
      name: 'Documents and semantics',
      description: 'How a page is built and how its structure is expressed.',
      skills: [
        {
          id: 'html-document-structure',
          name: 'Document structure',
          description:
            'The doctype, `<head>` and `<body>`, `<meta charset>` and viewport, the `lang` attribute, and how the parser builds the DOM.',
          questions: [...documentStructureQuestions, ...documentStructureAdvanced],
        },
        {
          id: 'html-semantic-elements',
          prerequisites: ['html-document-structure'],
          name: 'Semantic elements',
          description:
            'Choose between `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, `<footer>` and `<div>`, and build a sound heading structure.',
          questions: [...semanticElementsQuestions, ...semanticElementsAdvanced],
        },
        {
          id: 'html-tables',
          prerequisites: ['html-semantic-elements'],
          name: 'Tables',
          description:
            'Mark up data tables with `<caption>`, `<thead>`, `<tbody>`, `<tfoot>`, `<th scope>` and spanning cells.',
          questions: [...tablesQuestions, ...tablesAdvanced],
        },
      ],
    },
    {
      id: 'html-forms-topic',
      name: 'Forms',
      description: 'Collect input with native controls that work for everyone.',
      skills: [
        {
          id: 'html-forms',
          prerequisites: ['html-document-structure'],
          name: 'Forms and inputs',
          description:
            'Input types, `name` and `value`, validation attributes, `<select>` and `<textarea>`, button types and what a form submits.',
          questions: [...formsQuestions, ...formsAdvanced],
        },
        {
          id: 'html-labels',
          prerequisites: ['html-forms'],
          name: 'Labels and accessible form controls',
          description:
            'Label every control with `for`/`id` or wrapping labels, group with `<fieldset>` and `<legend>`, and connect hints and errors.',
          questions: labelsQuestions,
        },
      ],
    },
    {
      id: 'html-accessibility-topic',
      name: 'Accessibility',
      description: 'Make pages usable with a keyboard and a screen reader.',
      skills: [
        {
          id: 'html-accessibility',
          prerequisites: ['html-semantic-elements', 'html-labels'],
          name: 'Accessibility basics',
          description:
            'Alt text, buttons versus links, focus order and `tabindex`, and using ARIA only when native HTML is not enough.',
          questions: [...accessibilityQuestions, ...accessibilityAdvanced],
        },
      ],
    },
  ],
};
