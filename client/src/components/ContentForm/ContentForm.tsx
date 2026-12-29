import { gql, useMutation, useQuery } from "@apollo/client";
import { useRouter } from "next/router";
import { FC, FormEvent, useEffect, useRef, useState } from "react";
import { useForm } from "../../hooks/useForm";
import { useModal } from "../../hooks/useModal";
import { useUser } from "../../hooks/useUser";
import { useNotification } from "../../providers/notification";
import { Content } from "../../types/Content";
import { Category } from "../../types/Product";
import Button, { ClickStateRef } from "../Button";
import CategorySearch from "../CategorySearch";
import Input from "../Input";
import styles from "./ContentForm.module.scss";
import categoryStyles from "../CategorySearch/CategorySearch.module.scss";
import Selectable from "../Selectable";

interface Props {}

const CREATE_CONTENT = gql`
  mutation CreateContent($title: String, $detail: String!) {
    createContent(title: $title, detail: $detail) {
      id
      title
      detail
    }
  }
`;

const UPDATE_CONTENT = gql`
  mutation UpdateContent($id: String!, $title: String, $detail: String) {
    updateContent(id: $id, title: $title, detail: $detail) {
      id
      title
      detail
    }
  }
`;

const ATTACH_CATEGORY = gql`
  mutation AttachCategory($contentId: String!, $categoryId: String!) {
    attachCategory(contentId: $contentId, categoryId: $categoryId)
  }
`;

const DETACH_CATEGORY = gql`
  mutation DetachCategory($contentId: String!, $categoryId: String!) {
    detachCategory(contentId: $contentId, categoryId: $categoryId)
  }
`;

const CONTENT = gql`
  query Content($id: String!) {
    content(id: $id) {
      id
      title
      detail
      categories {
        id
        name
      }
    }
  }
`;

const INITIAL_STATE = {
  title: "",
  detail: "",
};

const ContentForm: FC<Props> = () => {
  const { query } = useRouter();
  const { user } = useUser();
  const { data: { content } = {} } = useQuery<{ content: Content }>(CONTENT, {
    variables: { id: query.id },
    skip: !query.id || !user?.isAdmin,
    fetchPolicy: "cache-and-network",
  });
  const formState = useForm((content as typeof INITIAL_STATE) ?? INITIAL_STATE);
  const [createContent] = useMutation(CREATE_CONTENT);
  const [updateContent] = useMutation(UPDATE_CONTENT);
  const { closeModal } = useModal();
  const { createToastNotification, createErrorNotification } =
    useNotification();
  const [attachCategory] = useMutation(ATTACH_CATEGORY);
  const [detachCategory] = useMutation(DETACH_CATEGORY);
  const enableButtonRef = useRef<ClickStateRef>();

  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    if (content?.categories) setCategories(content.categories);
  }, [content?.categories]);

  if (!user?.isAdmin) return null;

  const addCategory = (category: Category) => {
    setCategories((prev) => [...prev, category]);
  };

  const removeCategory = (category: Category) => {
    setCategories((prev) => prev.filter((c) => c.id !== category.id));
  };

  const saveCategories = async (contentId: string) => {
    await Promise.all([
      ...categories.map((category) => {
        if (!content?.categories.some((c) => c.id === category.id)) {
          attachCategory({
            variables: { categoryId: category.id, contentId },
          });
        }
      }),
      ...(content?.categories ?? []).map((category) => {
        if (!categories.some(({ id }) => category.id === id)) {
          detachCategory({ variables: { categoryId: category.id, contentId } });
        }
      }),
    ]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const isValid = formState.validate();
    if (!isValid) {
      enableButtonRef.current?.();
      return;
    }

    const { title, detail } = formState.values;
    if (content) {
      updateContent({
        variables: { id: content.id, title, detail },
        async onCompleted({ updateContent }) {
          await saveCategories(updateContent.id);
          formState.clear();
          enableButtonRef.current?.();
          createToastNotification({ title: "Content saved!" });
          closeModal();
        },
        onError(error) {
          createErrorNotification({
            title: "Problem saving content",
            body: error.message,
          });
          enableButtonRef.current?.();
        },
      });
    } else {
      createContent({
        variables: { title, detail },
        async onCompleted({ createContent }) {
          await saveCategories(createContent.id);
          formState.clear();
          enableButtonRef.current?.();
          createToastNotification({ title: "Content saved!" });
          closeModal();
        },
        onError(error) {
          createErrorNotification({
            title: "Problem saving content",
            body: error.message,
          });
          enableButtonRef.current?.();
        },
      });
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={styles.form}
      ref={formState.formRef}
    >
      <h2>Content</h2>
      <details className={styles.help} open={!content}>
        <summary>How content works</summary>
        <p>
          The <strong>category</strong> you pick below decides where an entry
          shows up on the site. An entry with no category doesn&apos;t appear
          anywhere.
        </p>
        <ul>
          <li>
            <strong>FAQ</strong>: appears on the FAQ page. Make one entry per
            question. Title is the question and Details is the answer. Every
            FAQ entry is listed.
          </li>
          <li>
            <strong>About the Maker</strong>: appears on the About page. Title
            is the heading and Details is the story. Keep just one entry; if
            there are several, only the first is shown.
          </li>
          <li>
            <strong>Banner</strong>: appears at the top of the home page, above
            the products. Title is the big heading and Details is the short line
            under it (only the first 240 characters show). Keep just one; with
            none, the site shows its usual heading. Handy for seasonal messages
            like a Valentine&apos;s sale.
          </li>
        </ul>
        <p>
          Blank lines in Details are kept. Changes show up on the site as soon
          as you save. To add a category, type its name (spelled as above) in the
          Search box under Categories and pick it from the results, or add it
          if it isn&apos;t listed yet. Click a selected category to remove it.
        </p>
      </details>
      <Input formState={formState} name="title" label="Title" />
      <Input
        formState={formState}
        name="detail"
        label="Details"
        type="textarea"
      />
      <h3 className={styles.categoryTitle}>Categories</h3>
      {!!categories.length && (
        <ul className={categoryStyles.categories}>
          {categories.map((category) => (
            <li className={categoryStyles.category} key={category.id}>
              <Selectable
                className={categoryStyles.text}
                onClick={() => removeCategory(category)}
              >
                {category.name}
              </Selectable>
            </li>
          ))}
        </ul>
      )}
      <CategorySearch selectedCategories={categories} onClick={addCategory} />{" "}
      <Button
        type="submit"
        className={styles.submit}
        disabled={!formState.isValid}
        enableButtonRef={enableButtonRef}
      >
        Submit
      </Button>
    </form>
  );
};

export default ContentForm;
