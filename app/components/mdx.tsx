import { MDXRemote } from 'next-mdx-remote/rsc'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { mdxComponents } from './mdx-components'

/** Renders blog Markdown with math, diagrams, and custom components. */
export function CustomMDX(props) {
  const options = {
    ...props.options,
    mdxOptions: {
      ...props.options?.mdxOptions,
      remarkPlugins: [
        ...(props.options?.mdxOptions?.remarkPlugins ?? []),
        remarkGfm,
        remarkMath,
      ],
      rehypePlugins: [...(props.options?.mdxOptions?.rehypePlugins ?? []), rehypeKatex],
    },
  }

  return (
    <MDXRemote
      {...props}
      options={options}
      components={{ ...mdxComponents, ...(props.components || {}) }}
    />
  )
}
