/** Script text that is safe inside a script element: `<\/script` reads the same in a string or a pattern. */
export const inlineScript = (code: string) => code.replace(/<\/script/gi, '<\\/script');
