import React, { useEffect, useImperativeHandle, useState } from 'react';
import { Bold, Heading2, Image as ImageIcon, TextQuote, X } from 'lucide-react';
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu, FloatingMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { MarkdownManager } from '@tiptap/markdown';
import { useLanguage } from '../contexts/LanguageContext';
import { photoIndex } from '../utils/story';
import './StoryEditor.css';

function PhotoView({ node, updateAttributes, deleteNode, selected }) {
    const { t } = useLanguage();
    return (
        <NodeViewWrapper className={`story-photo ${selected ? 'is-selected' : ''}`}>
            <img src={node.attrs.src} alt="" data-drag-handle draggable />
            <button type="button" onClick={deleteNode} title={t('locationForm.removePhoto')} aria-label={t('locationForm.removePhoto')}>
                <X size={16} />
            </button>
            <input
                value={node.attrs.alt || ''}
                // Brackets and line breaks would end the caption in Markdown
                onChange={event => updateAttributes({ alt: event.target.value.replace(/[[\]\n\\]/g, '') })}
                placeholder={t('locationForm.captionPlaceholder')}
                aria-label={t('locationForm.captionPlaceholder')}
            />
        </NodeViewWrapper>
    );
}

const Photo = Image.extend({ addNodeView: () => ReactNodeViewRenderer(PhotoView) });
const starterKit = StarterKit.configure({ underline: false, link: { openOnClick: false } });
const markdown = new MarkdownManager({ extensions: [starterKit, Photo] });

const mapNodes = (node, change) => ({
    ...node,
    ...(node.content && { content: node.content.flatMap(child => change(mapNodes(child, change))) })
});

const isWord = character => character !== undefined && /[\p{L}\p{N}]/u.test(character);
const hasMark = (node, type) => node?.marks?.some(mark => mark.type === type);

/**
 * Markdown does not see "**“你好。”**然后" as bold, because the bold part ends in
 * punctuation right before a word. Common in Chinese, so leave that punctuation out of the bold.
 */
function trimMarks(node) {
    if (!node.content?.some(child => child.marks?.length)) return node;
    const content = node.content.flatMap((child, i) => {
        const type = child.marks?.find(mark => ['bold', 'italic', 'strike'].includes(mark.type))?.type;
        if (child.type !== 'text' || !type) return [child];
        const before = node.content[i - 1];
        const after = node.content[i + 1];
        let { text } = child;
        let head = '';
        let tail = '';
        if (!hasMark(before, type) && isWord(before?.text?.at(-1))) head = text.match(/^[^\p{L}\p{N}]*/u)[0];
        text = text.slice(head.length);
        if (!hasMark(after, type) && isWord(after?.text?.[0])) tail = text.match(/[^\p{L}\p{N}]*$/u)[0];
        text = text.slice(0, text.length - tail.length);
        const plain = part => ({ ...child, text: part, marks: child.marks.filter(mark => mark.type !== type) });
        return [head && plain(head), text && { ...child, text }, tail && plain(tail)].filter(Boolean);
    });
    return { ...node, content };
}

function toDocument(text, photos) {
    const document = mapNodes(markdown.parse(text), node => {
        const index = node.type === 'image' ? photoIndex(node.attrs.src) : null;
        if (index === null) return [node];
        return photos[index] ? [{ ...node, attrs: { ...node.attrs, src: photos[index] } }] : [];
    });
    return document.content?.length ? document : ''; // the editor needs at least one paragraph
}

function toText(document, photos) {
    const portable = mapNodes(document, node => {
        if (node.type !== 'image') return [trimMarks(node)];
        const index = photos.indexOf(node.attrs.src);
        if (index >= 0) return [{ ...node, attrs: { ...node.attrs, src: `photo:${index}` } }];
        return /^https?:/.test(node.attrs.src) ? [node] : [];
    });
    return markdown.serialize(portable).replace(/\n{3,}/g, '\n\n').trim();
}

const keepFocus = event => event.preventDefault(); // keeps the selection, and the keyboard on phones

function Tools({ editor, onInsertPhoto, showLabels, isPhone }) {
    const { t } = useLanguage();
    const active = useEditorState({
        editor,
        selector: ({ editor: current }) => ({
            bold: current.isActive('bold'),
            quote: current.isActive('blockquote'),
            heading: current.isActive('heading')
        })
    });
    const tools = [
        ['bold', <Bold />, () => editor.chain().focus().toggleBold().run()],
        ['quote', <TextQuote />, () => editor.chain().focus().toggleBlockquote().run()],
        ['heading', <Heading2 />, () => editor.chain().focus().toggleHeading({ level: 2 }).run()],
        ['insertPhoto', <ImageIcon />, onInsertPhoto]
    ];
    return (
        <div className={`story-tools ${isPhone ? 'is-bar' : ''}`} role="toolbar">
            {tools.map(([name, icon, run]) => (
                <button
                    key={name}
                    type="button"
                    className={active[name] ? 'is-active' : ''}
                    aria-pressed={active[name]}
                    aria-label={t(`locationForm.${name}`)}
                    title={t(`locationForm.${name}`)}
                    onMouseDown={keepFocus}
                    onClick={run}
                >
                    {icon}
                    {showLabels && <span>{t(`locationForm.${name}`)}</span>}
                </button>
            ))}
        </div>
    );
}

/**
 * The writing area. Shows formatting as it will look and gives Markdown back through
 * `ref`: getText(photos), insertPhotos(urls), removePhoto(url).
 */
export default function StoryEditor({ ref, text, photos, isPhone, onChange, onFocus, onDropPhotos, onInsertPhoto }) {
    const { t } = useLanguage();
    const [initialContent] = useState(() => toDocument(text, photos));

    const editor = useEditor({
        extensions: [
            starterKit,
            Photo,
            Placeholder.configure({ placeholder: ({ editor: current }) => (current.isEmpty ? t('locationForm.textPlaceholder') : '') })
        ],
        content: initialContent,
        editorProps: { attributes: { class: 'story-text', 'aria-label': t('locationForm.textPlaceholder') } },
        onUpdate: onChange,
        onFocus
    });

    // Photos dropped or pasted into the text go right there
    useEffect(() => {
        const insertFiles = async (files, position) => {
            const urls = await onDropPhotos(files);
            editor.chain().focus().insertContentAt(position, urls.map(src => ({ type: 'image', attrs: { src } }))).run();
        };
        editor.setOptions({
            editorProps: {
                ...editor.options.editorProps,
                handleDrop: (view, event, _slice, isMove) => {
                    if (isMove || !event.dataTransfer?.files.length) return false;
                    event.preventDefault();
                    insertFiles([...event.dataTransfer.files], view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? view.state.doc.content.size);
                    return true;
                },
                handlePaste: (view, event) => {
                    const files = [...(event.clipboardData?.files ?? [])];
                    if (!files.length || event.clipboardData.getData('text/plain')) return false;
                    insertFiles(files, view.state.selection.from);
                    return true;
                }
            }
        });
    }, [editor, onDropPhotos]);

    useImperativeHandle(ref, () => ({
        getText: currentPhotos => toText(editor.getJSON(), currentPhotos),
        insertPhotos: urls => editor.chain().focus().insertContent([
            ...urls.map(src => ({ type: 'image', attrs: { src } })),
            { type: 'paragraph' }
        ]).run(),
        removePhoto: url => {
            const { tr, doc } = editor.state;
            doc.descendants((node, position) => {
                if (node.type.name === 'image' && node.attrs.src === url) tr.delete(tr.mapping.map(position), tr.mapping.map(position + node.nodeSize));
            });
            if (tr.docChanged) editor.view.dispatch(tr);
        }
    }), [editor]);

    const isEmpty = useEditorState({ editor, selector: ({ editor: current }) => current.isEmpty });

    return (
        <>
            {!isPhone && (
                <>
                    <BubbleMenu
                        editor={editor}
                        options={{ placement: 'bottom', offset: 10 }}
                        shouldShow={({ editor: current, state }) => !state.selection.empty && !current.isActive('image')}
                    >
                        <Tools editor={editor} onInsertPhoto={onInsertPhoto} showLabels />
                    </BubbleMenu>
                    <FloatingMenu
                        editor={editor}
                        options={{ placement: 'right', offset: 14 }}
                        shouldShow={({ editor: current, state }) => {
                            const { $from, empty } = state.selection;
                            return empty && !current.isEmpty && current.isFocused && $from.depth === 1
                                && $from.parent.type.name === 'paragraph' && !$from.parent.content.size;
                        }}
                    >
                        <Tools editor={editor} onInsertPhoto={onInsertPhoto} />
                    </FloatingMenu>
                </>
            )}
            <EditorContent editor={editor} />
            {isEmpty && (
                <div className="story-prompts">
                    <p>{t('locationForm.promptsTitle')}</p>
                    {['surprise', 'picture', 'company'].map(name => (
                        <button
                            key={name}
                            type="button"
                            onClick={() => editor.chain().focus().insertContent([
                                { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: t(`locationForm.prompts.${name}`) }] },
                                { type: 'paragraph' }
                            ]).run()}
                        >
                            {t(`locationForm.prompts.${name}`)}
                        </button>
                    ))}
                </div>
            )}
            {isPhone && <Tools editor={editor} onInsertPhoto={onInsertPhoto} isPhone />}
        </>
    );
}
