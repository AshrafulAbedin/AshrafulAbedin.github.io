        while (splitNeeded) {
            Node* newNode = new Node(current->leaf);

            int midIndex = (current->keys.size() - 1) / 2;
            int splitKey = current->keys[midIndex];

            for (int i = midIndex + 1; i < current->keys.size(); ++i)
                newNode->keys.push_back(current->keys[i]);

            current->keys.resize(midIndex);

            if (!current->leaf) {
                for (int i = midIndex + 1; i < current->children.size(); ++i)
                    newNode->children.push_back(current->children[i]);

                current->children.resize(midIndex + 1);
            }

            if (current == root) {
                Node* newRoot = new Node(false);
                newRoot->keys.push_back(splitKey);
                newRoot->children.push_back(current);
                newRoot->children.push_back(newNode);
                root = newRoot;
                break;
            } else {
                Node* parent = path.back();
                path.pop_back();

                int idx = 0;
                while (idx < parent->keys.size() && splitKey > parent->keys[idx]) idx++;

                parent->keys.insert(parent->keys.begin() + idx, splitKey);
                parent->children.insert(parent->children.begin() + idx + 1, newNode);

                if (parent->keys.size() >= m) {
                    current = parent;
                } else {
                    break;
                }
            }
        }
