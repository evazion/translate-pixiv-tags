import { css } from "@lit/reactive-element";
import { TAG_POSITIONS, TAG_SELECTOR } from "./shared";
import { addCss } from "../utils";
import { addCleanup } from "../lifecycle";

export default function initializeSauceNAO(findAndTranslate: FindAndTranslate) {
    addCss(css`
        /* Somehow inline-flex brakes position of textless icons only on SauceNAO */
        .tpt-artists,
        .tpt-tags {
            display: inline;
        }
    `);

    // http://saucenao.com/search.php?db=999&url=https%3A%2F%2Fcdn.donmai.us%2Fpreview%2F5e%2F8e%2F5e8e7a03c49906aaad157de8aeb188e4.jpg
    // http://saucenao.com/search.php?db=999&url=https%3A%2F%2Fcdn.donmai.us%2Fpreview%2Fad%2F90%2Fad90ad1cc3407f03955f22b427d21707.jpg
    // https://saucenao.com/search.php?db=999&url=http%3A%2F%2Fmedibangpaint.com%2Fwp-content%2Fuploads%2F2015%2F05%2Fgallerylist-04.jpg
    // https://saucenao.com/search.php?db=999&url=http%3A%2F%2Fpastyle.net%2FPLFG-0001_MelangelicTone%2Fimage%2Fartwork_MelangelicTone.jpg
    findAndTranslate(
        "artist",
        "a",
        {
            predicate: (el) => {
                const label = el.previousElementSibling;
                return (
                    label?.tagName === "STRONG" &&
                    ["Member:", "Author:", "Twitter:", "User ID:"].includes(
                        label.textContent?.trim(),
                    )
                );
            },
            classes: "inline",
            asyncMode: true,
            toProfileUrl: (el) => {
                const a = el as HTMLAnchorElement;
                if (
                    a.href.startsWith("https://twitter.com/") ||
                    a.href.startsWith("https://x.com/")
                ) {
                    return [
                        `https://x.com/${a.textContent?.slice(1)}`,
                        `https://x.com/i/user/${a.href.match(/\d+/)?.[0]}`,
                    ];
                }
                return a.href;
            },
        },
        "artist by link",
    );

    // store original text of a node, so TPT can translate again after restart
    const origText = Symbol("original textContent");
    type ModifiedNode = (ChildNode & { [origText]?: string }) | null;

    addCleanup(() => {
        document.querySelectorAll(TAG_SELECTOR).forEach((el) => {
            const node: ModifiedNode = el.nextSibling;
            if (node && origText in node) {
                node.textContent = node[origText]!;
                delete node[origText];
            }
        });
    }, true);

    function getFollowingText(el: HTMLElement) {
        const node: ModifiedNode = el.nextSibling;
        if (!node || node.nodeType !== Node.TEXT_NODE) return null;
        const text = node[origText] ?? node.textContent;
        return text?.trim() ? text.split(",") : null;
    }

    function cleanUpFollowingText(tag: HTMLElement) {
        let node: ModifiedNode = tag.nextSibling;
        if (!node || node.nodeType !== Node.TEXT_NODE) return;

        let text: string;
        if (origText in node) {
            text = node[origText]!;
        } else {
            text = node[origText] = node.textContent ?? "";
        }
        for (const el of Array.from(tag.children)) {
            text = text.replace(el.textContent.trim(), "");
        }
        text = text.replace(/(,\s*){2,}/g, ", ").replace(/^, |, $/g, "");
        if (text[0] !== " ") text = " " + text;
        if (text.trim()) text = "," + text;

        node.textContent = text;
    }

    findAndTranslate(
        "artistByName",
        ".resulttitle > strong, .resultcontentcolumn > strong",
        {
            tagPosition: TAG_POSITIONS.afterend,
            toTagName: getFollowingText,
            onadded: cleanUpFollowingText,
            asyncMode: true,
            classes: "inline",
        },
        "artist by name",
    );

    findAndTranslate(
        "tag",
        ".resultcontentcolumn :not(.subtext)>strong",
        {
            tagPosition: TAG_POSITIONS.afterend,
            toTagName: getFollowingText,
            onadded: cleanUpFollowingText,
            asyncMode: true,
            classes: "no-brackets",
        },
        "tags strong",
    );

    findAndTranslate(
        "tag",
        ".resultcontentcolumn br",
        {
            tagPosition: TAG_POSITIONS.afterend,
            toTagName: getFollowingText,
            onadded: cleanUpFollowingText,
            asyncMode: true,
            classes: "no-brackets",
        },
        "tags br",
    );
}
