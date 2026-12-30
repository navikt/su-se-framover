import { BodyShort, ErrorMessage, Label } from '@navikt/ds-react';
import type EasyMDE from 'easymde';
import 'easymde/dist/easymde.min.css';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { rensLimtInnTekst } from '~src/utils/fritekst/fritekstUtil.ts';
import styles from './TextareaWithAutosave.module.less';

// Overskrift 1 og 2, fet skrift og punktliste. Ikoner settes som tekst for å unngå Font Awesome fra CDN.
const lagToolbar = (EasyMDEKlasse: typeof EasyMDE): EasyMDE.Options['toolbar'] => [
    {
        name: 'heading-1',
        action: EasyMDEKlasse.toggleHeading1,
        className: styles.markdownToolbarKnapp,
        icon: 'H1',
        title: 'Overskrift 1',
    },
    {
        name: 'heading-2',
        action: EasyMDEKlasse.toggleHeading2,
        className: styles.markdownToolbarKnapp,
        icon: 'H2',
        title: 'Overskrift 2',
    },
    {
        name: 'bold',
        action: EasyMDEKlasse.toggleBold,
        className: styles.markdownToolbarKnapp,
        icon: '<strong>B</strong>',
        title: 'Fet skrift',
    },
    {
        name: 'unordered-list',
        action: EasyMDEKlasse.toggleUnorderedList,
        className: styles.markdownToolbarKnapp,
        icon: '• Liste',
        title: 'Punktliste',
    },
];

// Slår av alle standard hurtigtaster unntatt overskrift 1 og 2, fet skrift og punktliste.
const shortcuts: EasyMDE.Options['shortcuts'] = {
    toggleBold: 'Cmd-B',
    toggleItalic: null,
    drawLink: null,
    toggleHeadingSmaller: null,
    toggleHeadingBigger: null,
    toggleHeading1: 'Ctrl-Alt-1',
    toggleHeading2: 'Ctrl-Alt-2',
    toggleHeading3: null,
    toggleHeading4: null,
    toggleHeading5: null,
    toggleHeading6: null,
    cleanBlock: null,
    drawImage: null,
    toggleBlockquote: null,
    toggleOrderedList: null,
    toggleUnorderedList: 'Cmd-L',
    toggleCheckList: null,
    toggleCodeBlock: null,
    togglePreview: null,
    toggleSideBySide: null,
    toggleFullScreen: null,
};

const MarkdownEditor = (props: {
    label: ReactNode;
    description?: ReactNode;
    value: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    readOnly?: boolean;
    error?: string;
}) => {
    const id = useId();
    const labelId = `${id}-label`;
    const descriptionId = `${id}-description`;
    const errorId = `${id}-error`;

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [editor, setEditor] = useState<EasyMDE | null>(null);
    const valueRef = useRef(props.value);
    const readOnlyRef = useRef(props.readOnly);
    const onChangeRef = useRef(props.onChange);
    const onBlurRef = useRef(props.onBlur);
    valueRef.current = props.value;
    readOnlyRef.current = props.readOnly;
    onChangeRef.current = props.onChange;
    onBlurRef.current = props.onBlur;

    // EasyMDE/CodeMirror bruker `document` ved import. Dynamisk import i effekten holder
    // modulen ute av serverrendering og tester, og gir en egen chunk som lastes ved behov.
    useEffect(() => {
        let avbrutt = false;
        let instans: EasyMDE | null = null;

        void import('easymde').then(({ default: EasyMDEKlasse }) => {
            if (avbrutt || !textareaRef.current) return;

            instans = new EasyMDEKlasse({
                element: textareaRef.current,
                initialValue: valueRef.current,
                autoDownloadFontAwesome: false,
                spellChecker: false,
                nativeSpellcheck: true,
                inputStyle: 'contenteditable',
                status: false,
                toolbar: readOnlyRef.current ? false : lagToolbar(EasyMDEKlasse),
                toolbarTips: true,
                // Samme punkttegn som fritekstUtil gjenkjenner ved innliming.
                unorderedListStyle: '-',
                shortcuts,
                minHeight: '120px',
                forceSync: false,
            });
            const mde = instans;
            const cm = mde.codemirror;

            // La Tab flytte fokus ut av editoren (unngå tastaturfelle, WCAG 2.1.2).
            cm.setOption('extraKeys', {
                ...(cm.getOption('extraKeys') as Record<string, unknown>),
                Tab: false,
                'Shift-Tab': false,
            });

            cm.on('change', () => onChangeRef.current(mde.value()));
            cm.on('blur', () => onBlurRef.current());
            cm.on('paste', (_, e) => {
                if (cm.getOption('readOnly')) return;
                e.preventDefault();
                cm.replaceSelection(rensLimtInnTekst(e.clipboardData?.getData('text') ?? ''));
            });

            setEditor(mde);
        });

        return () => {
            avbrutt = true;
            if (instans) {
                instans.cleanup();
                instans.toTextArea();
            }
            setEditor(null);
        };
    }, []);

    // Synk verdi som endres utenfra (f.eks. reset av skjema).
    useEffect(() => {
        if (editor && editor.value() !== props.value) {
            editor.value(props.value);
        }
    }, [editor, props.value]);

    useEffect(() => {
        editor?.codemirror.setOption('readOnly', props.readOnly ?? false);
    }, [editor, props.readOnly]);

    // Koble label, beskrivelse og feil til selve inputfeltet for skjermlesere.
    useEffect(() => {
        const input = editor?.codemirror.getInputField();
        if (!input) return;
        input.setAttribute('aria-labelledby', labelId);
        input.setAttribute('aria-multiline', 'true');
        input.setAttribute('role', 'textbox');
        const describedBy = [props.description ? descriptionId : null, props.error ? errorId : null]
            .filter(Boolean)
            .join(' ');
        if (describedBy) input.setAttribute('aria-describedby', describedBy);
        else input.removeAttribute('aria-describedby');
        if (props.error) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
        if (props.readOnly) input.setAttribute('aria-readonly', 'true');
        else input.removeAttribute('aria-readonly');
    }, [editor, labelId, descriptionId, errorId, props.description, props.error, props.readOnly]);

    return (
        <div className={styles.markdownEditor}>
            <Label as="div" id={labelId}>
                {props.label}
            </Label>
            {props.description && (
                <BodyShort as="div" id={descriptionId} className={styles.markdownDescription}>
                    {props.description}
                </BodyShort>
            )}
            <textarea ref={textareaRef} defaultValue={props.value} />
            {props.error && <ErrorMessage id={errorId}>{props.error}</ErrorMessage>}
        </div>
    );
};

export default MarkdownEditor;
